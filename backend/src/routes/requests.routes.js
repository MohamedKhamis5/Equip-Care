import express from 'express';
import db from '../db/connection.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { uploadMiddleware, formatBytes } from '../middleware/upload.js';
import { createNotification } from '../services/notificationWorker.js';

const router = express.Router();

// GET /api/requests/filters
router.get('/filters', authenticate, (_req, res) => {
  const technicians = db
    .prepare("SELECT id, full_name, specialization FROM users WHERE role = 'Maintenance Staff' AND status = 'Active' ORDER BY full_name")
    .all();
  const locations = db.prepare('SELECT DISTINCT location FROM maintenance_requests ORDER BY location').all().map((r) => r.location);
  return res.json({ technicians, locations });
});

// GET /api/requests/summary (Staff KPI cards on P15)
router.get('/summary', authenticate, (req, res) => {
  const isStaff = req.user.role === 'Maintenance Staff';
  const where = isStaff ? 'WHERE assigned_staff_id = ?' : req.user.role === 'User' ? 'WHERE user_id = ?' : '';
  const params = isStaff || req.user.role === 'User' ? [req.user.id] : [];

  const all = db.prepare(`SELECT status, priority FROM maintenance_requests ${where}`).all(...params);
  const assigned = all.filter((r) => r.status !== 'Completed' && r.status !== 'Closed').length;
  const waiting = all.filter((r) => r.status === 'Waiting').length;
  const inProgress = all.filter((r) => r.status === 'In progress').length;
  const completed = all.filter((r) => r.status === 'Completed').length;
  const urgent = all.filter((r) => r.priority === 'High' && r.status !== 'Completed' && r.status !== 'Closed').length;

  return res.json({ assigned, waiting, inProgress, completed, urgent, total: all.length });
});

// GET /api/requests
router.get('/', authenticate, (req, res) => {
  const { search = '', priority = '', status = '', technicianId = '', location = '', unassignedOnly = '', page = 1, limit = 6 } = req.query;
  const conditions = [];
  const params = [];

  if (req.user.role === 'User') {
    conditions.push('mr.user_id = ?');
    params.push(req.user.id);
  } else if (req.user.role === 'Maintenance Staff') {
    conditions.push('mr.assigned_staff_id = ?');
    params.push(req.user.id);
  }

  if (search.trim()) {
    conditions.push('(mr.request_code LIKE ? OR mr.problem_title LIKE ? OR d.name LIKE ? OR mr.location LIKE ?)');
    const q = `%${search.trim()}%`;
    params.push(q, q, q, q);
  }
  if (priority) {
    conditions.push('mr.priority = ?');
    params.push(priority);
  }
  if (status) {
    if (status === 'Urgent') {
      conditions.push("mr.priority = 'High'");
    } else {
      conditions.push('mr.status = ?');
      params.push(status);
    }
  }
  if (technicianId) {
    conditions.push('mr.assigned_staff_id = ?');
    params.push(Number(technicianId));
  }
  if (location) {
    conditions.push('mr.location = ?');
    params.push(location);
  }
  if (unassignedOnly === 'true') {
    conditions.push('mr.assigned_staff_id IS NULL');
  } else if (unassignedOnly === 'false') {
    conditions.push('mr.assigned_staff_id IS NOT NULL');
  }

  const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const total = db
    .prepare(`SELECT COUNT(*) as c FROM maintenance_requests mr JOIN devices d ON d.id = mr.device_id ${whereSql}`)
    .get(...params).c;

  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.max(1, Math.min(100, Number(limit) || 6));
  const offset = (pageNum - 1) * pageSize;

  const orderBy = req.user.role === 'Maintenance Staff'
    ? "ORDER BY CASE mr.priority WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 ELSE 3 END, mr.id DESC"
    : 'ORDER BY mr.id DESC';

  const items = db
    .prepare(`
      SELECT mr.*,
        d.name as device_name, d.device_code, d.serial_number as device_serial,
        u.full_name as requester_name,
        tech.full_name as technician_name
      FROM maintenance_requests mr
      JOIN devices d ON d.id = mr.device_id
      JOIN users u ON u.id = mr.user_id
      LEFT JOIN users tech ON tech.id = mr.assigned_staff_id
      ${whereSql}
      ${orderBy}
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

// GET /api/requests/:id
router.get('/:id', authenticate, (req, res) => {
  const row = db
    .prepare(`
      SELECT mr.*,
        d.name as device_name, d.device_code, d.serial_number as device_serial, d.category as device_category,
        u.full_name as requester_name, u.email as requester_email,
        tech.full_name as technician_name, tech.specialization as technician_specialization
      FROM maintenance_requests mr
      JOIN devices d ON d.id = mr.device_id
      JOIN users u ON u.id = mr.user_id
      LEFT JOIN users tech ON tech.id = mr.assigned_staff_id
      WHERE mr.id = ?
    `)
    .get(req.params.id);

  if (!row) return res.status(404).json({ error: 'Maintenance request not found.' });

  if (req.user.role === 'User' && row.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Unauthorized to view this request.' });
  }
  if (req.user.role === 'Maintenance Staff' && row.assigned_staff_id !== req.user.id) {
    return res.status(403).json({ error: 'This request is not assigned to you.' });
  }

  const attachments = db.prepare('SELECT * FROM request_attachments WHERE request_id = ? ORDER BY id ASC').all(row.id);
  const updates = db.prepare('SELECT * FROM request_updates WHERE request_id = ? ORDER BY id DESC').all(row.id);
  const deviceHistory = db.prepare('SELECT * FROM maintenance_history WHERE device_id = ? ORDER BY id DESC').all(row.device_id);

  return res.json({ request: row, attachments, updates, deviceHistory });
});

// POST /api/requests (Report a problem on P10)
router.post('/', authenticate, uploadMiddleware.array('attachments', 5), (req, res) => {
  try {
    const { deviceId, problemTitle, problemType = 'Hardware', priority = 'Medium', problemDescription, location } = req.body || {};

    if (!deviceId || !problemTitle?.trim() || !problemDescription?.trim()) {
      return res.status(400).json({ error: 'Device, problem title, and problem description are required.' });
    }

    const device = db.prepare('SELECT * FROM devices WHERE id = ?').get(Number(deviceId));
    if (!device) return res.status(404).json({ error: 'Selected device does not exist.' });

    const maxRow = db.prepare('SELECT MAX(id) as maxId FROM maintenance_requests').get();
    const nextNum = Math.max(63, (maxRow?.maxId || 0) + 50);
    const requestCode = `ID ${String(nextNum).padStart(3, '0')}`;

    const now = new Date();
    const submittedAt = now.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
    const submittedTime = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const shortStamp = `${now.toLocaleDateString('en-US', { month: 'short', day: '2-digit' })} · ${submittedTime}`;
    const assignedAt = `${submittedAt} · ${submittedTime}`;

    // Auto-assign to the maintenance staff with the fewest open requests
    const staffList = db
      .prepare("SELECT id, full_name FROM users WHERE role = 'Maintenance Staff' AND status = 'Active'")
      .all();

    let assignedStaffId = null;
    let assignedStaffName = null;
    if (staffList.length > 0) {
      const staffWithLoad = staffList.map((s) => {
        const openCount = db
          .prepare("SELECT COUNT(*) as c FROM maintenance_requests WHERE assigned_staff_id = ? AND status NOT IN ('Completed', 'Closed')")
          .get(s.id).c;
        return { ...s, openCount };
      });
      staffWithLoad.sort((a, b) => a.openCount - b.openCount);
      assignedStaffId = staffWithLoad[0].id;
      assignedStaffName = staffWithLoad[0].full_name;
    }

    const info = db.prepare(`
      INSERT INTO maintenance_requests
        (request_code, device_id, user_id, assigned_staff_id, problem_title, problem_type, priority, problem_description, location, status, submitted_at, submitted_time, assigned_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      requestCode,
      device.id,
      req.user.id,
      assignedStaffId,
      problemTitle.trim(),
      problemType,
      ['Low', 'Medium', 'High'].includes(priority) ? priority : 'Medium',
      problemDescription.trim(),
      (location || device.location).trim(),
      assignedStaffId ? 'Assigned' : 'Waiting',
      submittedAt,
      submittedTime,
      assignedStaffId ? assignedAt : ''
    );

    const requestId = info.lastInsertRowid;

    // Store attachments if any
    const files = req.files || [];
    for (const file of files) {
      db.prepare('INSERT INTO request_attachments (request_id, file_name, file_path, file_size_label) VALUES (?, ?, ?, ?)')
        .run(requestId, file.originalname, `/uploads/${file.filename}`, formatBytes(file.size));
    }

    // Update device status to Needs repair
    db.prepare("UPDATE devices SET status = 'Needs repair', updated_at = datetime('now') WHERE id = ?").run(device.id);

    // Log initial update timeline item
    const fileNote = files.length ? ` with ${files.length} file${files.length > 1 ? 's' : ''}` : '';
    db.prepare('INSERT INTO request_updates (request_id, author_id, author_name, message, timestamp_label) VALUES (?, ?, ?, ?, ?)')
      .run(requestId, req.user.id, req.user.full_name, `Request sent${fileNote}.`, shortStamp);

    // Send confirmation notification to user (UC-25)
    createNotification({
      userId: req.user.id,
      deviceId: device.id,
      requestId,
      type: 'Confirmation',
      title: 'Request received',
      message: assignedStaffId
        ? `Your request (${problemTitle.trim()}) was received and assigned to ${assignedStaffName}.`
        : `We got your request (${problemTitle.trim()}). We will assign a technician soon.`,
      refLabel: `${requestCode} · ${device.name}`,
    });

    // Notify assigned staff if auto-assigned
    if (assignedStaffId) {
      db.prepare('INSERT INTO request_updates (request_id, author_id, author_name, message, timestamp_label) VALUES (?, ?, ?, ?, ?)')
        .run(requestId, null, 'System', `Request auto-assigned to ${assignedStaffName}.`, shortStamp);

      createNotification({
        userId: assignedStaffId,
        deviceId: device.id,
        requestId,
        type: 'Assignment',
        title: 'New request assigned',
        message: `You were assigned ${requestCode} · ${problemTitle.trim()} at ${(location || device.location).trim()}.`,
        refLabel: `${requestCode} · ${device.name}`,
      });
    }

    const created = db.prepare('SELECT * FROM maintenance_requests WHERE id = ?').get(requestId);
    return res.status(201).json({
      request: created,
      message: assignedStaffId
        ? `Request ${requestCode} submitted and assigned to ${assignedStaffName}.`
        : `Request ${requestCode} submitted.`,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/requests/:id/comments (Add comment on P11)
router.post('/:id/comments', authenticate, (req, res) => {
  const { message } = req.body || {};
  if (!message?.trim()) {
    return res.status(400).json({ error: 'Comment message cannot be empty.' });
  }

  const row = db.prepare('SELECT * FROM maintenance_requests WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Request not found.' });

  if (req.user.role === 'User' && row.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Unauthorized.' });
  }

  const now = new Date();
  const stamp = `${now.toLocaleDateString('en-US', { month: 'short', day: '2-digit' })} · ${now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
  db.prepare('INSERT INTO request_updates (request_id, author_id, author_name, message, timestamp_label) VALUES (?, ?, ?, ?, ?)')
    .run(row.id, req.user.id, req.user.full_name, message.trim(), stamp);

  const updates = db.prepare('SELECT * FROM request_updates WHERE request_id = ? ORDER BY id DESC').all(row.id);
  return res.status(201).json({ updates, message: 'Comment added.' });
});

// PATCH /api/requests/:id/staff-update (Maintenance Staff Repair Update on P16)
router.patch('/:id/staff-update', authenticate, authorizeRoles('Maintenance Staff', 'Admin'), (req, res) => {
  const row = db
    .prepare('SELECT mr.*, d.name as device_name FROM maintenance_requests mr JOIN devices d ON d.id = mr.device_id WHERE mr.id = ?')
    .get(req.params.id);

  if (!row) return res.status(404).json({ error: 'Maintenance request not found.' });
  if (req.user.role === 'Maintenance Staff' && row.assigned_staff_id !== req.user.id) {
    return res.status(403).json({ error: 'You are not assigned to this maintenance request.' });
  }

  const {
    status = row.status,
    cause = row.cause,
    workDone = row.work_done,
    notes = row.notes,
    repairCost = row.repair_cost,
    timeSpentHours = row.time_spent_hours,
    finishDate = row.finish_date,
  } = req.body || {};

  const allowedStatuses = new Set(['Assigned', 'In progress', 'Completed']);
  const nextStatus = allowedStatuses.has(status) ? status : row.status;

  const now = new Date();
  const stamp = `${now.toLocaleDateString('en-US', { month: 'short', day: '2-digit' })} · ${now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
  const dateLabel = finishDate || now.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });

  const startedAt = nextStatus === 'In progress' && !row.started_at
    ? `${now.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })} · ${now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`
    : row.started_at;

  const completedAt = nextStatus === 'Completed' ? dateLabel : row.completed_at;

  db.prepare(`
    UPDATE maintenance_requests
    SET status = ?, cause = ?, work_done = ?, notes = ?, repair_cost = ?, time_spent_hours = ?,
        finish_date = ?, started_at = ?, completed_at = ?
    WHERE id = ?
  `).run(
    nextStatus,
    cause,
    workDone,
    notes,
    Number(repairCost) || 0,
    Number(timeSpentHours) || 0,
    finishDate,
    startedAt,
    completedAt,
    row.id
  );

  // Sync device status
  if (nextStatus === 'In progress') {
    db.prepare("UPDATE devices SET status = 'Under repair', updated_at = datetime('now') WHERE id = ?").run(row.device_id);
  } else if (nextStatus === 'Completed') {
    db.prepare("UPDATE devices SET status = 'Working', updated_at = datetime('now') WHERE id = ?").run(row.device_id);

    // Record in maintenance_history if not already recorded for this request
    const existingHist = db.prepare('SELECT id FROM maintenance_history WHERE request_id = ?').get(row.id);
    if (!existingHist) {
      db.prepare(`
        INSERT INTO maintenance_history (device_id, request_id, technician_id, technician_name, maintenance_date, problem, cause, repair_done, repair_cost, duration_hours, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Completed')
      `).run(
        row.device_id,
        row.id,
        req.user.id,
        req.user.full_name,
        dateLabel,
        row.problem_title,
        cause || 'Hardware wear',
        workDone || 'Completed maintenance and verified operation',
        Number(repairCost) || 0,
        Number(timeSpentHours) || 1.0
      );
    }
  }

  // Timeline update message
  const updateSummary = workDone?.trim() || cause?.trim() || `Status updated to ${nextStatus}.`;
  db.prepare('INSERT INTO request_updates (request_id, author_id, author_name, message, timestamp_label) VALUES (?, ?, ?, ?, ?)')
    .run(row.id, req.user.id, req.user.full_name, updateSummary, stamp);

  // Notify request owner on status change (UC-18, UC-19, UC-26)
  if (nextStatus !== row.status || nextStatus === 'Completed') {
    createNotification({
      userId: row.user_id,
      deviceId: row.device_id,
      requestId: row.id,
      type: 'Update',
      title: nextStatus === 'Completed' ? 'Request completed' : `Repair ${nextStatus.toLowerCase()}`,
      message: nextStatus === 'Completed'
        ? `${req.user.full_name} completed maintenance on ${row.device_name}.`
        : `${req.user.full_name} updated your ${row.device_name} request to ${nextStatus}.`,
      refLabel: `${row.request_code} · ${row.device_name}`,
    });
  }

  const updated = db.prepare('SELECT * FROM maintenance_requests WHERE id = ?').get(row.id);
  const updates = db.prepare('SELECT * FROM request_updates WHERE request_id = ? ORDER BY id DESC').all(row.id);
  return res.json({ request: updated, updates, message: nextStatus === 'Completed' ? 'Request completed and saved to repair history.' : 'Repair update saved.' });
});

// DELETE /api/requests/:id (Admin permanently deletes a maintenance request)
router.delete('/:id', authenticate, authorizeRoles('Admin'), (req, res) => {
  const row = db.prepare('SELECT * FROM maintenance_requests WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Maintenance request not found.' });

  db.prepare('DELETE FROM maintenance_requests WHERE id = ?').run(row.id);

  const remainingOpen = db
    .prepare("SELECT COUNT(*) as c FROM maintenance_requests WHERE device_id = ? AND status NOT IN ('Completed', 'Closed')")
    .get(row.device_id).c;
  if (remainingOpen === 0) {
    db.prepare(
      "UPDATE devices SET status = 'Working', updated_at = datetime('now') WHERE id = ? AND status IN ('Needs repair', 'Under repair')"
    ).run(row.device_id);
  }

  return res.json({ message: `Deleted request ${row.request_code}.` });
});

export default router;
