import express from 'express';
import db from '../db/connection.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { uploadMiddleware } from '../middleware/upload.js';
import { analyzeDeviceRecommendation } from '../utils/analytics.js';
import { buildDevicePassportPDF } from '../utils/pdf.js';
import { createExpirableShareToken, hashShareToken } from '../utils/crypto.js';

const router = express.Router();

// GET /api/devices/shared/:token (Public expirable Device Passport viewer REQ-35)
router.get('/shared/:token', (req, res) => {
  const tokenHash = hashShareToken(req.params.token);
  const passport = db
    .prepare('SELECT * FROM device_passports WHERE share_token_hash = ?')
    .get(tokenHash);

  if (!passport) {
    return res.status(404).json({ error: 'Shared passport link is invalid.' });
  }
  if (passport.share_expires_at && new Date(passport.share_expires_at).getTime() < Date.now()) {
    return res.status(410).json({ error: 'This shared passport link has expired.' });
  }

  const device = db.prepare('SELECT * FROM devices WHERE id = ?').get(passport.device_id);
  const documents = db.prepare('SELECT * FROM documents WHERE device_id = ? ORDER BY id DESC').all(device.id);
  const history = db.prepare('SELECT * FROM maintenance_history WHERE device_id = ? ORDER BY id DESC').all(device.id);
  const recommendation = analyzeDeviceRecommendation(device, history);

  return res.json({ device, passport, documents, history, recommendation });
});

// GET /api/devices/filters
router.get('/filters', authenticate, (req, res) => {
  const isAdminOrStaff = req.user.role !== 'User';
  const where = isAdminOrStaff ? '' : 'WHERE user_id = ?';
  const params = isAdminOrStaff ? [] : [req.user.id];

  const categories = db.prepare(`SELECT DISTINCT category FROM devices ${where} ORDER BY category`).all(...params).map((r) => r.category);
  const locations = db.prepare(`SELECT DISTINCT location FROM devices ${where} ORDER BY location`).all(...params).map((r) => r.location);
  const statuses = ['Working', 'Under repair', 'Needs repair', 'Inactive'];
  const suppliers = db.prepare('SELECT DISTINCT supplier FROM devices WHERE supplier != "" ORDER BY supplier').all().map((r) => r.supplier);

  return res.json({ categories, locations, statuses, suppliers });
});

// GET /api/devices
router.get('/', authenticate, (req, res) => {
  const { search = '', category = '', location = '', status = '', page = 1, limit = 6 } = req.query;
  const conditions = [];
  const params = [];

  if (req.user.role === 'User') {
    conditions.push('d.user_id = ?');
    params.push(req.user.id);
  }
  if (search.trim()) {
    conditions.push('(d.name LIKE ? OR d.device_code LIKE ? OR d.brand LIKE ? OR d.model LIKE ? OR d.serial_number LIKE ? OR d.location LIKE ?)');
    const q = `%${search.trim()}%`;
    params.push(q, q, q, q, q, q);
  }
  if (category) {
    conditions.push('d.category = ?');
    params.push(category);
  }
  if (location) {
    conditions.push('d.location = ?');
    params.push(location);
  }
  if (status) {
    conditions.push('d.status = ?');
    params.push(status);
  }

  const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const total = db.prepare(`SELECT COUNT(*) as c FROM devices d ${whereSql}`).get(...params).c;

  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.max(1, Math.min(100, Number(limit) || 6));
  const offset = (pageNum - 1) * pageSize;

  const items = db
    .prepare(`
      SELECT d.*,
        (SELECT COUNT(*) FROM maintenance_history mh WHERE mh.device_id = d.id) as repair_count
      FROM devices d
      ${whereSql}
      ORDER BY d.id ASC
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

// GET /api/devices/:id
router.get('/:id', authenticate, (req, res) => {
  const device = db.prepare('SELECT * FROM devices WHERE id = ?').get(req.params.id);
  if (!device) return res.status(404).json({ error: 'Device not found.' });

  if (req.user.role === 'User' && device.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Unauthorized access to this device.' });
  }

  const passport = db.prepare('SELECT * FROM device_passports WHERE device_id = ?').get(device.id);
  const documents = db.prepare('SELECT * FROM documents WHERE device_id = ? ORDER BY id DESC').all(device.id);
  const history = db.prepare('SELECT * FROM maintenance_history WHERE device_id = ? ORDER BY id DESC').all(device.id);
  const recommendation = analyzeDeviceRecommendation(device, history);

  return res.json({
    device,
    passport,
    documents,
    history,
    recommendation,
  });
});

// POST /api/devices
router.post('/', authenticate, uploadMiddleware.single('photo'), (req, res) => {
  try {
    const {
      name,
      deviceCode,
      category,
      condition = 'New',
      brand = '',
      model = '',
      serialNumber = '',
      location,
      purchaseDate = '',
      purchasePrice = 0,
      warrantyEnds = '',
      supplier = '',
      description = '',
      status = 'Working',
    } = req.body || {};

    if (!name?.trim() || !category?.trim() || !location?.trim()) {
      return res.status(400).json({ error: 'Device name, category, and location are required.' });
    }

    let finalCode = (deviceCode || '').trim();
    if (!finalCode) {
      const maxRow = db.prepare('SELECT MAX(id) as maxId FROM devices').get();
      const nextNum = (maxRow?.maxId || 0) + 1;
      finalCode = `ID ${String(nextNum).padStart(3, '0')}`;
    }

    const dup = db.prepare('SELECT id FROM devices WHERE device_code = ?').get(finalCode);
    if (dup) {
      return res.status(409).json({ error: `Device ID "${finalCode}" already exists.` });
    }

    const photoUrl = req.file ? `/uploads/${req.file.filename}` : '';
    const subtitle = [brand, model, description].filter(Boolean).join(' ').slice(0, 90) || `${category} at ${location}`;

    const info = db.prepare(`
      INSERT INTO devices (device_code, user_id, name, subtitle, category, condition, brand, model, serial_number, location, purchase_date, purchase_price, warranty_ends, supplier, description, status, photo_url)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      finalCode,
      req.user.id,
      name.trim(),
      subtitle,
      category.trim(),
      condition,
      brand.trim(),
      model.trim(),
      serialNumber.trim(),
      location.trim(),
      purchaseDate,
      Number(purchasePrice) || 0,
      warrantyEnds,
      supplier.trim(),
      description.trim(),
      status,
      photoUrl
    );

    const deviceId = info.lastInsertRowid;
    db.prepare('INSERT INTO device_passports (device_id, passport_code) VALUES (?, ?)').run(
      deviceId,
      `PSP-${finalCode.replace(/\s+/g, '')}`
    );

    const created = db.prepare('SELECT * FROM devices WHERE id = ?').get(deviceId);
    return res.status(201).json({ device: created, message: 'Device added successfully.' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// PUT /api/devices/:id
router.put('/:id', authenticate, uploadMiddleware.single('photo'), (req, res) => {
  const existing = db.prepare('SELECT * FROM devices WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Device not found.' });
  if (req.user.role === 'User' && existing.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Unauthorized to edit this device.' });
  }

  const body = req.body || {};
  const name = body.name?.trim() || existing.name;
  const category = body.category?.trim() || existing.category;
  const location = body.location?.trim() || existing.location;
  const condition = body.condition || existing.condition;
  const brand = body.brand !== undefined ? body.brand : existing.brand;
  const model = body.model !== undefined ? body.model : existing.model;
  const serialNumber = body.serialNumber !== undefined ? body.serialNumber : existing.serial_number;
  const purchaseDate = body.purchaseDate !== undefined ? body.purchaseDate : existing.purchase_date;
  const purchasePrice = body.purchasePrice !== undefined ? Number(body.purchasePrice) || 0 : existing.purchase_price;
  const warrantyEnds = body.warrantyEnds !== undefined ? body.warrantyEnds : existing.warranty_ends;
  const supplier = body.supplier !== undefined ? body.supplier : existing.supplier;
  const description = body.description !== undefined ? body.description : existing.description;
  const status = body.status || existing.status;
  const photoUrl = req.file ? `/uploads/${req.file.filename}` : existing.photo_url;
  const subtitle = [brand, model].filter(Boolean).join(' ') || existing.subtitle;

  db.prepare(`
    UPDATE devices
    SET name = ?, subtitle = ?, category = ?, condition = ?, brand = ?, model = ?, serial_number = ?,
        location = ?, purchase_date = ?, purchase_price = ?, warranty_ends = ?, supplier = ?,
        description = ?, status = ?, photo_url = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    name, subtitle, category, condition, brand, model, serialNumber,
    location, purchaseDate, purchasePrice, warrantyEnds, supplier,
    description, status, photoUrl, existing.id
  );

  db.prepare("UPDATE device_passports SET last_updated = datetime('now') WHERE device_id = ?").run(existing.id);

  const updated = db.prepare('SELECT * FROM devices WHERE id = ?').get(existing.id);
  return res.json({ device: updated, message: 'Device updated successfully.' });
});

// DELETE /api/devices/:id
router.delete('/:id', authenticate, (req, res) => {
  const existing = db.prepare('SELECT * FROM devices WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Device not found.' });
  if (req.user.role === 'User' && existing.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Unauthorized to delete this device.' });
  }

  db.prepare('DELETE FROM devices WHERE id = ?').run(existing.id);
  return res.json({ message: 'Device deleted.' });
});

// GET /api/devices/:id/passport/pdf
router.get('/:id/passport/pdf', authenticate, (req, res) => {
  const device = db.prepare('SELECT * FROM devices WHERE id = ?').get(req.params.id);
  if (!device) return res.status(404).json({ error: 'Device not found.' });
  if (req.user.role === 'User' && device.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Unauthorized.' });
  }

  const passport = db.prepare('SELECT * FROM device_passports WHERE device_id = ?').get(device.id);
  const documents = db.prepare('SELECT * FROM documents WHERE device_id = ? ORDER BY id DESC').all(device.id);
  const history = db.prepare('SELECT * FROM maintenance_history WHERE device_id = ? ORDER BY id DESC').all(device.id);
  const recommendation = analyzeDeviceRecommendation(device, history);

  buildDevicePassportPDF(res, { device, passport, documents, history, recommendation });
});

// POST /api/devices/:id/passport/share
router.post('/:id/passport/share', authenticate, (req, res) => {
  const device = db.prepare('SELECT * FROM devices WHERE id = ?').get(req.params.id);
  if (!device) return res.status(404).json({ error: 'Device not found.' });
  if (req.user.role === 'User' && device.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Unauthorized.' });
  }

  const ttlHours = Number(req.body?.ttlHours) || 48;
  const { rawToken, tokenHash, expiresAt } = createExpirableShareToken(ttlHours);

  db.prepare(`
    UPDATE device_passports
    SET share_token_hash = ?, share_expires_at = ?, last_updated = datetime('now')
    WHERE device_id = ?
  `).run(tokenHash, expiresAt, device.id);

  return res.json({
    token: rawToken,
    expiresAt,
    sharePath: `/passport/shared/${rawToken}`,
  });
});

export default router;
