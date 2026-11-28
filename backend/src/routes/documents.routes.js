import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import db from '../db/connection.js';
import { authenticate } from '../middleware/auth.js';
import { uploadMiddleware, formatBytes, uploadsDir } from '../middleware/upload.js';
import { extractDocumentData } from '../utils/ocr.js';

const router = express.Router();

// GET /api/documents
router.get('/', authenticate, (req, res) => {
  const { search = '', docType = '', deviceId = '', date = '', page = 1, limit = 6 } = req.query;
  const conditions = ['doc.ocr_confirmed = 1'];
  const params = [];

  if (req.user.role === 'User') {
    conditions.push('doc.user_id = ?');
    params.push(req.user.id);
  }
  if (search.trim()) {
    conditions.push('(doc.file_name LIKE ? OR doc.doc_type LIKE ? OR d.name LIKE ?)');
    const q = `%${search.trim()}%`;
    params.push(q, q, q);
  }
  if (docType) {
    conditions.push('doc.doc_type = ?');
    params.push(docType);
  }
  if (deviceId) {
    conditions.push('doc.device_id = ?');
    params.push(Number(deviceId));
  }
  if (date.trim()) {
    conditions.push('doc.uploaded_at LIKE ?');
    params.push(`%${date.trim()}%`);
  }

  const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const total = db
    .prepare(`SELECT COUNT(*) as c FROM documents doc LEFT JOIN devices d ON d.id = doc.device_id ${whereSql}`)
    .get(...params).c;

  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.max(1, Math.min(100, Number(limit) || 6));
  const offset = (pageNum - 1) * pageSize;

  const items = db
    .prepare(`
      SELECT doc.*, d.name as device_name, d.device_code
      FROM documents doc
      LEFT JOIN devices d ON d.id = doc.device_id
      ${whereSql}
      ORDER BY doc.id DESC
      LIMIT ? OFFSET ?
    `)
    .all(...params, pageSize, offset);

  return res.json({
    items,
    total,
    page: pageNum,
    limit: pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  });
});

// POST /api/documents/scan (Upload + run Tesseract.js OCR -> returns draft document & extracted fields for P8)
router.post('/scan', authenticate, uploadMiddleware.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please select a receipt, warranty, or document file to scan.' });
    }

    const userDevices = db
      .prepare('SELECT id, name, device_code, serial_number FROM devices WHERE user_id = ?')
      .all(req.user.id);

    const ocrResult = await extractDocumentData(req.file.path, req.file.originalname, userDevices);
    const uploadedAt = new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
    const sizeLabel = formatBytes(req.file.size);
    const fileUrl = `/uploads/${req.file.filename}`;

    const info = db.prepare(`
      INSERT INTO documents
        (device_id, user_id, file_name, doc_type, file_path, mime_type, file_size_bytes, file_size_label,
         invoice_number, supplier, invoice_date, total_amount, extracted_serial, extracted_warranty_ends, ocr_raw_text, ocr_confirmed, uploaded_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
    `).run(
      ocrResult.fields.deviceId ? Number(ocrResult.fields.deviceId) : null,
      req.user.id,
      req.file.originalname,
      ocrResult.fields.documentType || 'Invoice',
      fileUrl,
      req.file.mimetype,
      req.file.size,
      sizeLabel,
      ocrResult.fields.invoiceNumber,
      ocrResult.fields.supplier,
      ocrResult.fields.invoiceDate,
      ocrResult.fields.totalAmount,
      ocrResult.fields.serialNumber,
      ocrResult.fields.warrantyEnds,
      ocrResult.rawText,
      uploadedAt
    );

    const document = db.prepare('SELECT * FROM documents WHERE id = ?').get(info.lastInsertRowid);
    return res.status(201).json({
      document,
      ocr: ocrResult,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/documents/:id
router.get('/:id', authenticate, (req, res) => {
  const doc = db
    .prepare(`
      SELECT doc.*, d.name as device_name, d.device_code
      FROM documents doc
      LEFT JOIN devices d ON d.id = doc.device_id
      WHERE doc.id = ?
    `)
    .get(req.params.id);

  if (!doc) return res.status(404).json({ error: 'Document not found.' });
  if (req.user.role === 'User' && doc.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Unauthorized.' });
  }
  return res.json({ document: doc });
});

// POST /api/documents/:id/confirm (Confirm & Save reviewed OCR fields on P8)
router.post('/:id/confirm', authenticate, (req, res) => {
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(req.params.id);
  if (!doc) return res.status(404).json({ error: 'Document not found.' });
  if (req.user.role === 'User' && doc.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Unauthorized.' });
  }

  const {
    docType = doc.doc_type,
    invoiceNumber = '',
    supplier = '',
    invoiceDate = '',
    totalAmount = '',
    serialNumber = '',
    deviceId = null,
    warrantyEnds = '',
  } = req.body || {};

  const validTypes = new Set(['Manual', 'Warranty', 'Invoice', 'Check', 'Repair record']);
  const finalType = validTypes.has(docType) ? docType : 'Invoice';
  const linkedDeviceId = deviceId ? Number(deviceId) : doc.device_id;

  db.prepare(`
    UPDATE documents
    SET doc_type = ?, invoice_number = ?, supplier = ?, invoice_date = ?, total_amount = ?,
        extracted_serial = ?, device_id = ?, extracted_warranty_ends = ?, ocr_confirmed = 1
    WHERE id = ?
  `).run(
    finalType,
    invoiceNumber.trim(),
    supplier.trim(),
    invoiceDate.trim(),
    totalAmount.trim(),
    serialNumber.trim(),
    linkedDeviceId,
    warrantyEnds.trim(),
    doc.id
  );

  // Sync warranty or supplier onto linked device if missing/updated
  if (linkedDeviceId) {
    if (warrantyEnds?.trim()) {
      db.prepare('UPDATE devices SET warranty_ends = ?, updated_at = datetime(\'now\') WHERE id = ?').run(warrantyEnds.trim(), linkedDeviceId);
    }
    if (supplier?.trim()) {
      db.prepare('UPDATE devices SET supplier = ?, updated_at = datetime(\'now\') WHERE id = ? AND supplier = \'\'').run(supplier.trim(), linkedDeviceId);
    }
  }

  const updated = db.prepare('SELECT * FROM documents WHERE id = ?').get(doc.id);
  return res.json({ document: updated, message: 'Document verified and saved.' });
});

// GET /api/documents/:id/download
router.get('/:id/download', authenticate, (req, res) => {
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(req.params.id);
  if (!doc) return res.status(404).json({ error: 'Document not found.' });
  if (req.user.role === 'User' && doc.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Unauthorized.' });
  }

  const relativeName = path.basename(doc.file_path || '');
  const diskPath = path.join(uploadsDir, relativeName);
  if (!relativeName || !fs.existsSync(diskPath)) {
    return res.status(404).json({ error: 'File asset not found on server.' });
  }
  return res.download(diskPath, doc.file_name);
});

// DELETE /api/documents/:id
router.delete('/:id', authenticate, (req, res) => {
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(req.params.id);
  if (!doc) return res.status(404).json({ error: 'Document not found.' });
  if (req.user.role === 'User' && doc.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Unauthorized.' });
  }
  db.prepare('DELETE FROM documents WHERE id = ?').run(doc.id);
  return res.json({ message: 'Document deleted.' });
});

export default router;
