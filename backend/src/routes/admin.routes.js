import express from 'express';
import bcrypt from 'bcryptjs';
import db from '../db/connection.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { analyzeDeviceRecommendation } from '../utils/analytics.js';
import { buildAdminReportPDF } from '../utils/pdf.js';
import { createNotification } from '../services/notificationWorker.js';
import { encryptSensitive } from '../utils/crypto.js';

const router = express.Router();

// All routes in admin.routes.js require Admin role
router.use(authenticate, authorizeRoles('Admin'));

// GET /api/admin/overview (P17_ADMIN DASHBOARD)
router.get('/overview', (_req, res) => {
  const totalDevices = db.prepare('SELECT COUNT(*) as c FROM devices').get().c;
  const allReqs = db.prepare(`
    SELECT mr.*, d.name as device_name, u.full_name as requester_name, tech.full_name as tech_name
    FROM maintenance_requests mr
    JOIN devices d ON d.id = mr.device_id
    JOIN users u ON u.id = mr.user_id
    LEFT JOIN users tech ON tech.id = mr.assigned_staff_id
    ORDER BY mr.id DESC
  `).all();

  const waiting = allReqs.filter((r) => r.status === 'Waiting');
  const inProgress = allReqs.filter((r) => r.status === 'In progress' || r.status === 'Assigned' || r.status === 'Planned');
  const completed = allReqs.filter((r) => r.status === 'Completed');
  const closed = allReqs.filter((r) => r.status === 'Closed');
  const urgent = allReqs.filter((r) => r.priority === 'High' && r.status !== 'Completed' && r.status !== 'Closed');

  // Technicians workload
  const techs = db
    .prepare("SELECT id, full_name, specialization FROM users WHERE role = 'Maintenance Staff' AND status = 'Active' ORDER BY id ASC")
    .all();

  const workload = techs.map((t) => {
    const openCount = db
      .prepare("SELECT COUNT(*) as c FROM maintenance_requests WHERE assigned_staff_id = ? AND status NOT IN ('Completed', 'Closed')")
      .get(t.id).c;
    return {
      id: t.id,
      fullName: t.full_name,
      specialization: t.specialization || 'General equipment',
      openCount,
      capacity: 8,
    };
  });

  // Recent activity feed combining updates + problems + new users
  const recentUpdates = db
    .prepare('SELECT author_name, message, timestamp_label, request_id FROM request_updates ORDER BY id DESC LIMIT 6')
    .all();
  const recentActivity = recentUpdates.map((u) => ({
    label: `${u.author_name}: ${u.message}`,
    time: u.timestamp_label,
  }));

  return res.json({
    kpis: {
      totalDevices,
      totalRequests: allReqs.length,
      waitingCount: waiting.length,
      inProgressCount: inProgress.length,
      completedCount: completed.length,
      urgentCount: urgent.length,
    },
    requestProgress: {
      total: allReqs.length,
      segments: [
        { label: 'Completed', count: completed.length, color: '#11958F' },
        { label: 'In progress', count: inProgress.length, color: '#6AA7CC' },
        { label: 'Waiting', count: waiting.length, color: '#E59A24' },
        { label: 'Closed', count: closed.length, color: '#D3D7D5' },
      ],
    },
    workload,
    waitingQueue: waiting.slice(0, 5),
    recentActivity: recentActivity.slice(0, 5),
  });
});

// GET /api/admin/users (P18_MANAGE USERS)
router.get('/users', (req, res) => {
  const { search = '', role = '' } = req.query;
  const conditions = [];
  const params = [];

  if (search.trim()) {
    conditions.push('(u.full_name LIKE ? OR u.email LIKE ?)');
    const q = `%${search.trim()}%`;
    params.push(q, q);
  }
  if (role && role !== 'All roles') {
    conditions.push('u.role = ?');
    params.push(role);
  }

  const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const users = db
    .prepare(`
      SELECT u.id, u.full_name, u.email, u.role, u.specialization, u.status, u.registered_at,
        (SELECT COUNT(*) FROM devices d WHERE d.user_id = u.id) as device_count
      FROM users u
      ${whereSql}
      ORDER BY u.id ASC
    `)
    .all(...params);

  return res.json({ items: users, total: users.length });
});

// POST /api/admin/users (+ Add user on P18)
router.post('/users', async (req, res) => {
  try {
    const { fullName, email, password = 'EquipCare123!', role = 'User', specialization = '' } = req.body || {};
    if (!fullName?.trim() || !email?.trim()) {
      return res.status(400).json({ error: 'Full name and email are required.' });
    }
    const existing = db.prepare('SELECT id FROM users WHERE lower(email) = lower(?)').get(email.trim());
    if (existing) return res.status(409).json({ error: 'Email already registered.' });

    const assignedRole = ['User', 'Maintenance Staff', 'Admin'].includes(role) ? role : 'User';
    const hash = await bcrypt.hash(password, 10);
    const registeredAt = new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
    const info = db.prepare(`
      INSERT INTO users (full_name, email, password_hash, role, specialization, phone_encrypted, status, email_verified, registered_at)
      VALUES (?, ?, ?, ?, ?, ?, 'Active', 1, ?)
    `).run(fullName.trim(), email.trim().toLowerCase(), hash, assignedRole, specialization.trim(), encryptSensitive(''), registeredAt);

    const created = db
      .prepare('SELECT id, full_name, email, role, specialization, status, registered_at FROM users WHERE id = ?')
      .get(info.lastInsertRowid);
    return res.status(201).json({ user: created, message: 'User created successfully.' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// PATCH /api/admin/users/:id (Update role or active status on P18)
router.patch('/users/:id', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found.' });

  const { role, status, specialization } = req.body || {};
  const nextRole = ['User', 'Maintenance Staff', 'Admin'].includes(role) ? role : user.role;
  const nextStatus = ['Active', 'Inactive'].includes(status) ? status : user.status;
  const nextSpec = specialization !== undefined ? specialization : user.specialization;

  db.prepare('UPDATE users SET role = ?, status = ?, specialization = ? WHERE id = ?')
    .run(nextRole, nextStatus, nextSpec, user.id);

  const updated = db
    .prepare('SELECT id, full_name, email, role, specialization, status, registered_at, (SELECT COUNT(*) FROM devices d WHERE d.user_id = users.id) as device_count FROM users WHERE id = ?')
    .get(user.id);
  return res.json({ user: updated, message: 'User account updated.' });
});

// DELETE /api/admin/users/:id (Permanently delete a user account on P18)
router.delete('/users/:id', (req, res) => {
  const targetId = Number(req.params.id);
  if (targetId === req.user.id) {
    return res.status(400).json({ error: 'You cannot delete your own active admin account.' });
  }

  const user = db.prepare('SELECT id, full_name FROM users WHERE id = ?').get(targetId);
  if (!user) return res.status(404).json({ error: 'User not found.' });

  db.prepare('UPDATE request_updates SET author_id = NULL WHERE author_id = ?').run(targetId);
  db.prepare('UPDATE maintenance_history SET technician_id = NULL WHERE technician_id = ?').run(targetId);
  db.prepare('UPDATE system_problems SET reported_by_id = NULL WHERE reported_by_id = ?').run(targetId);
  db.prepare('DELETE FROM users WHERE id = ?').run(targetId);

  return res.json({ message: `Deleted ${user.full_name}.` });
});

// GET /api/admin/users/:id/devices (P19_SHOW USERS DEVICES)
router.get('/users/:id/devices', (req, res) => {
  const user = db
    .prepare('SELECT id, full_name, email, role, status FROM users WHERE id = ?')
    .get(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found.' });

  const devices = db
    .prepare(`
      SELECT d.*, (SELECT COUNT(*) FROM maintenance_history mh WHERE mh.device_id = d.id) as repair_count
      FROM devices d
      WHERE d.user_id = ?
      ORDER BY d.id ASC
    `)
    .all(user.id);

  return res.json({ user, devices });
});

// GET /api/admin/technicians (P20_ASSIGN A TECHNICIAN)
router.get('/technicians', (_req, res) => {
  const techs = db
    .prepare("SELECT id, full_name, email, specialization FROM users WHERE role = 'Maintenance Staff' AND status = 'Active' ORDER BY id ASC")
    .all();

  const items = techs.map((t) => {
    const openCount = db
      .prepare("SELECT COUNT(*) as c FROM maintenance_requests WHERE assigned_staff_id = ? AND status NOT IN ('Completed', 'Closed')")
      .get(t.id).c;
    return {
      ...t,
      specialization: t.specialization || 'General maintenance',
      openCount,
      capacity: 8,
    };
  });

  return res.json({ items });
});

// POST /api/admin/requests/:id/assign (Confirm technician assignment on P20)
router.post('/requests/:id/assign', (req, res) => {
  const { technicianId } = req.body || {};
  const request = db
    .prepare('SELECT mr.*, d.name as device_name FROM maintenance_requests mr JOIN devices d ON d.id = mr.device_id WHERE mr.id = ?')
    .get(req.params.id);

  if (!request) return res.status(404).json({ error: 'Maintenance request not found.' });

  const tech = db
    .prepare("SELECT id, full_name FROM users WHERE id = ? AND role = 'Maintenance Staff'")
    .get(Number(technicianId));
  if (!tech) return res.status(404).json({ error: 'Selected technician not found.' });

  const now = new Date();
  const stamp = `${now.toLocaleDateString('en-US', { month: 'short', day: '2-digit' })} · ${now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
  const fullStamp = `${now.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })} · ${now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
  const nextStatus = request.status === 'Waiting' ? 'Assigned' : request.status;

  db.prepare(`
    UPDATE maintenance_requests
    SET assigned_staff_id = ?, admin_id = ?, status = ?, assigned_at = ?
    WHERE id = ?
  `).run(tech.id, req.user.id, nextStatus, fullStamp, request.id);

  db.prepare('INSERT INTO request_updates (request_id, author_id, author_name, message, timestamp_label) VALUES (?, ?, ?, ?, ?)')
    .run(request.id, req.user.id, req.user.full_name, `Request assigned to ${tech.full_name}.`, stamp);

  // Notify User and Technician (UC-25)
  createNotification({
    userId: request.user_id,
    deviceId: request.device_id,
    requestId: request.id,
    type: 'Assignment',
    title: 'Technician assigned',
    message: `Your request was assigned to ${tech.full_name}.`,
    refLabel: `${request.request_code} · ${request.device_name}`,
  });

  createNotification({
    userId: tech.id,
    deviceId: request.device_id,
    requestId: request.id,
    type: 'Assignment',
    title: 'New request assigned',
    message: `You were assigned ${request.request_code} (${request.problem_title}) at ${request.location}.`,
    refLabel: `${request.request_code} · ${request.device_name}`,
  });

  return res.json({ message: `Assigned ${request.request_code} to ${tech.full_name}.` });
});

// GET /api/admin/system-problems (P21_SHOW SYSTEM PROBLEMS)
router.get('/system-problems', (req, res) => {
  const { search = '', category = '', priority = '', status = '' } = req.query;
  const all = db.prepare('SELECT * FROM system_problems ORDER BY id DESC').all();

  const notFixedCount = all.filter((p) => p.status !== 'Fixed' && p.status !== 'Closed').length;
  const highPriorityOpen = all.filter((p) => p.priority === 'High' && p.status !== 'Fixed' && p.status !== 'Closed').length;
  const fixedThisWeek = all.filter((p) => p.status === 'Fixed' || p.status === 'Closed').length;

  let filtered = all;
  if (search.trim()) {
    const q = search.trim().toLowerCase();
    filtered = filtered.filter((p) => p.title.toLowerCase().includes(q) || p.problem_code.toLowerCase().includes(q) || p.description.toLowerCase().includes(q));
  }
  if (category) filtered = filtered.filter((p) => p.category === category);
  if (priority) filtered = filtered.filter((p) => p.priority === priority);
  if (status) filtered = filtered.filter((p) => p.status === status);

  return res.json({
    kpis: {
      notFixed: notFixedCount,
      highPriority: highPriorityOpen,
      fixedThisWeek,
      avgFixTime: '2.1 days',
    },
    items: filtered,
    categories: ['Login', 'Scanner', 'Notifications', 'Documents', 'Reports', 'Device'],
  });
});

// POST /api/admin/system-problems
router.post('/system-problems', (req, res) => {
  const { title, description, category = 'Device', priority = 'Medium', source = 'Admin check' } = req.body || {};
  if (!title?.trim() || !description?.trim()) {
    return res.status(400).json({ error: 'Title and description are required.' });
  }
  const maxRow = db.prepare('SELECT MAX(id) as maxId FROM system_problems').get();
  const nextNum = 302 + (maxRow?.maxId || 0);
  const code = `ID ${nextNum}`;
  const reportedAt = new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });

  const info = db.prepare(`
    INSERT INTO system_problems (problem_code, title, description, category, priority, status, source, reported_by_id, reported_at)
    VALUES (?, ?, ?, ?, ?, 'Open', ?, ?, ?)
  `).run(code, title.trim(), description.trim(), category, priority, source, req.user.id, reportedAt);

  const created = db.prepare('SELECT * FROM system_problems WHERE id = ?').get(info.lastInsertRowid);
  return res.status(201).json({ problem: created, message: 'System problem logged.' });
});

// PATCH /api/admin/system-problems/:id
router.patch('/system-problems/:id', (req, res) => {
  const prob = db.prepare('SELECT * FROM system_problems WHERE id = ?').get(req.params.id);
  if (!prob) return res.status(404).json({ error: 'Problem not found.' });

  const { status } = req.body || {};
  const allowed = new Set(['Open', 'Checking', 'Working on it', 'Fixed', 'Closed']);
  if (!allowed.has(status)) {
    return res.status(400).json({ error: 'Invalid status.' });
  }

  const resolvedAt = status === 'Fixed' || status === 'Closed' ? new Date().toISOString() : null;
  db.prepare('UPDATE system_problems SET status = ?, resolved_at = ? WHERE id = ?').run(status, resolvedAt, prob.id);

  const updated = db.prepare('SELECT * FROM system_problems WHERE id = ?').get(prob.id);
  return res.json({ problem: updated, message: `Problem marked as ${status}.` });
});

// DELETE /api/admin/system-problems/:id (Only allowed once problem is Fixed or Closed)
router.delete('/system-problems/:id', (req, res) => {
  const prob = db.prepare('SELECT * FROM system_problems WHERE id = ?').get(req.params.id);
  if (!prob) return res.status(404).json({ error: 'Problem not found.' });

  if (prob.status !== 'Fixed' && prob.status !== 'Closed') {
    return res.status(400).json({
      error: 'Only fixed or closed problems can be deleted. Mark the problem as Fixed first.',
    });
  }

  db.prepare('DELETE FROM system_problems WHERE id = ?').run(prob.id);
  return res.json({ message: `Deleted ${prob.problem_code}.` });
});

function buildReportsPayload(range = '6m') {
  const devices = db.prepare('SELECT * FROM devices').all();
  const workingDevices = devices.filter((d) => d.status === 'Working').length;
  const requests = db.prepare('SELECT * FROM maintenance_requests').all();
  const history = db.prepare('SELECT * FROM maintenance_history').all();

  const totalRepairCost = history.reduce((s, h) => s + Number(h.repair_cost || 0), 0);

  // Range scaling for realistic time window charts (Last 30 days / Last 6 months / Last 12 months)
  const monthlyRequests = range === '30d'
    ? [
        { label: 'Wk 1', count: 9, cost: 1850 },
        { label: 'Wk 2', count: 12, cost: 2400 },
        { label: 'Wk 3', count: 8, cost: 1620 },
        { label: 'Wk 4', count: 14, cost: 3100 },
      ]
    : range === '12m'
      ? [
          { label: 'May', count: 18, cost: 3100 },
          { label: 'Jul', count: 22, cost: 4400 },
          { label: 'Sep', count: 26, cost: 5100 },
          { label: 'Nov', count: 24, cost: 4200 },
          { label: 'Jan', count: 27, cost: 5200 },
          { label: 'Apr', count: 40, cost: 8700 },
        ]
      : [
          { label: 'Nov', count: 24, cost: 4200 },
          { label: 'Dec', count: 31, cost: 6100 },
          { label: 'Jan', count: 27, cost: 5200 },
          { label: 'Feb', count: 35, cost: 7800 },
          { label: 'Mar', count: 29, cost: 6400 },
          { label: 'Apr', count: 40, cost: 8700 },
        ];

  const totalReqRange = monthlyRequests.reduce((s, m) => s + m.count, 0);
  const totalCostRange = monthlyRequests.reduce((s, m) => s + m.cost, 0);

  // Most repaired devices from live DB
  const deviceRepairStats = devices
    .map((d) => {
      const dh = history.filter((h) => h.device_id === d.id);
      const cost = dh.reduce((s, r) => s + Number(r.repair_cost || 0), 0);
      const rec = analyzeDeviceRecommendation(d, dh);
      return {
        id: d.id,
        name: d.name,
        deviceCode: d.device_code,
        repairs: dh.length,
        totalCost: cost,
        recommendation: rec,
      };
    })
    .sort((a, b) => b.repairs - a.repairs || b.totalCost - a.totalCost);

  const highCount = requests.filter((r) => r.priority === 'High').length;
  const medCount = requests.filter((r) => r.priority === 'Medium').length;
  const lowCount = requests.filter((r) => r.priority === 'Low').length;
  const reqTotal = Math.max(1, requests.length);

  return {
    range,
    rangeLabel: range === '30d' ? 'Last 30 days' : range === '12m' ? 'Last 12 months' : 'Last 6 months',
    kpis: {
      totalDevices: devices.length,
      workingDevices,
      totalRequests: Math.max(totalReqRange, requests.length),
      avgFixDays: '1.8',
      totalRepairCost: Math.max(totalCostRange, totalRepairCost),
    },
    monthlySeries: monthlyRequests,
    statusBreakdown: {
      completed: requests.filter((r) => r.status === 'Completed').length,
      inProgress: requests.filter((r) => r.status === 'In progress' || r.status === 'Assigned' || r.status === 'Planned').length,
      waiting: requests.filter((r) => r.status === 'Waiting').length,
      closed: requests.filter((r) => r.status === 'Closed').length,
    },
    priorityBreakdown: [
      { label: 'High', pct: Math.round((highCount / reqTotal) * 100), color: '#E04F44' },
      { label: 'Medium', pct: Math.round((medCount / reqTotal) * 100), color: '#E59A24' },
      { label: 'Low', pct: Math.round((lowCount / reqTotal) * 100), color: '#11958F' },
    ],
    mostRepaired: deviceRepairStats.slice(0, 4),
    recommendations: deviceRepairStats.slice(0, 3).map((item) => ({
      id: item.id,
      name: item.name,
      decision: item.recommendation.decision,
      note: item.recommendation.decision === 'Not enough data'
        ? 'Needs more repair data'
        : `Repair costs are ${item.recommendation.costRatioPct}% of purchase price`,
    })),
  };
}

// GET /api/admin/reports (P22_REPORTS)
router.get('/reports', (req, res) => {
  const { range = '6m' } = req.query;
  return res.json(buildReportsPayload(range));
});

// GET /api/admin/reports/pdf
router.get('/reports/pdf', (req, res) => {
  const { range = '6m' } = req.query;
  const payload = buildReportsPayload(range);
  buildAdminReportPDF(res, payload);
});

export default router;
