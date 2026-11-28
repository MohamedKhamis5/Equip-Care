import express from 'express';
import db from '../db/connection.js';
import { authenticate } from '../middleware/auth.js';
import { analyzeDeviceRecommendation } from '../utils/analytics.js';

const router = express.Router();

// GET /api/analytics/dashboard (User Dashboard KPIs & condition summary on P3)
router.get('/dashboard', authenticate, (req, res) => {
  const isUser = req.user.role === 'User';
  const devWhere = isUser ? 'WHERE user_id = ?' : '';
  const devParams = isUser ? [req.user.id] : [];

  const devices = db.prepare(`SELECT status FROM devices ${devWhere}`).all(...devParams);
  const totalDevices = devices.length;
  const working = devices.filter((d) => d.status === 'Working').length;
  const underRepair = devices.filter((d) => d.status === 'Under repair').length;
  const needsRepair = devices.filter((d) => d.status === 'Needs repair').length;
  const inactive = devices.filter((d) => d.status === 'Inactive').length;

  const pct = (n) => (totalDevices > 0 ? Math.round((n / totalDevices) * 100) : 0);

  const reqWhere = isUser ? 'WHERE user_id = ?' : '';
  const requests = db.prepare(`SELECT status FROM maintenance_requests ${reqWhere}`).all(...devParams);
  const openRequests = requests.filter((r) => r.status !== 'Completed' && r.status !== 'Closed').length;
  const waitingForApproval = requests.filter((r) => r.status === 'Waiting').length;

  return res.json({
    kpis: {
      totalDevices,
      working,
      repairRequests: openRequests,
      waitingForApproval,
      workingPct: pct(working),
    },
    breakdown: [
      { label: 'Working', count: working, pct: pct(working), color: '#11958F' },
      { label: 'Under repair', count: underRepair, pct: pct(underRepair), color: '#E59A24' },
      { label: 'Needs repair', count: needsRepair, pct: pct(needsRepair), color: '#E04F44' },
      { label: 'Inactive', count: inactive, pct: pct(inactive), color: '#C8CDCB' },
    ],
  });
});

// GET /api/analytics/repair-history (P12_REPAIR HISTORY)
router.get('/repair-history', authenticate, (req, res) => {
  const { deviceId = '', search = '', year = '', technician = '', status = '', page = 1, limit = 6 } = req.query;

  // Device selector list
  const devSql = req.user.role === 'User'
    ? 'SELECT id, device_code, name, location, category, status, purchase_date, purchase_price FROM devices WHERE user_id = ? ORDER BY id ASC'
    : 'SELECT id, device_code, name, location, category, status, purchase_date, purchase_price FROM devices ORDER BY id ASC';
  const devices = req.user.role === 'User'
    ? db.prepare(devSql).all(req.user.id)
    : db.prepare(devSql).all();

  let selectedDevice = null;
  if (deviceId) {
    selectedDevice = devices.find((d) => String(d.id) === String(deviceId)) || null;
  } else {
    selectedDevice = devices[0] || null;
  }

  const conditions = [];
  const params = [];

  if (selectedDevice && deviceId !== 'all') {
    conditions.push('mh.device_id = ?');
    params.push(selectedDevice.id);
  } else if (req.user.role === 'User') {
    conditions.push('d.user_id = ?');
    params.push(req.user.id);
  }

  if (search.trim()) {
    conditions.push('(mh.problem LIKE ? OR mh.cause LIKE ? OR mh.repair_done LIKE ? OR mh.technician_name LIKE ?)');
    const q = `%${search.trim()}%`;
    params.push(q, q, q, q);
  }
  if (year) {
    conditions.push('mh.maintenance_date LIKE ?');
    params.push(`%${year}%`);
  }
  if (technician) {
    conditions.push('mh.technician_name = ?');
    params.push(technician);
  }
  if (status) {
    conditions.push('mh.status = ?');
    params.push(status);
  }

  const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const allMatched = db
    .prepare(`
      SELECT mh.*, d.name as device_name, d.device_code
      FROM maintenance_history mh
      JOIN devices d ON d.id = mh.device_id
      ${whereSql}
      ORDER BY mh.id DESC
    `)
    .all(...params);

  // Full stats for selected device (unfiltered)
  const devHistory = selectedDevice
    ? db.prepare('SELECT * FROM maintenance_history WHERE device_id = ?').all(selectedDevice.id)
    : allMatched;

  const totalCost = devHistory.reduce((s, r) => s + Number(r.repair_cost || 0), 0);
  const analysis = selectedDevice ? analyzeDeviceRecommendation(selectedDevice, devHistory) : null;
  const shownTotal = allMatched.reduce((s, r) => s + Number(r.repair_cost || 0), 0);

  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.max(1, Math.min(50, Number(limit) || 6));
  const paged = allMatched.slice((pageNum - 1) * pageSize, pageNum * pageSize);

  // Filter options
  const allTechs = db.prepare('SELECT DISTINCT technician_name FROM maintenance_history ORDER BY technician_name').all().map((r) => r.technician_name);
  const years = ['2025', '2024', '2023', '2022'];

  return res.json({
    devices,
    selectedDevice,
    stats: {
      repairCount: devHistory.length,
      ageMonths: analysis?.ageMonths || 12,
      monthsPerRepair: devHistory.length > 0 ? Math.max(1, Math.round((analysis?.ageMonths || 12) / devHistory.length)) : 0,
      totalCost,
      purchasePrice: selectedDevice?.purchase_price || 0,
      costRatioPct: analysis?.costRatioPct || 0,
      shownTotal,
    },
    filters: { technicians: allTechs, years, statuses: ['Completed', 'Fixed'] },
    items: paged,
    total: allMatched.length,
    page: pageNum,
    totalPages: Math.max(1, Math.ceil(allMatched.length / pageSize)),
  });
});

// GET /api/analytics/recommendations (P13_REPAIR OR REPLACE)
router.get('/recommendations', authenticate, (_req, res) => {
  const isUser = _req.user.role === 'User';
  const devices = isUser
    ? db.prepare('SELECT * FROM devices WHERE user_id = ? ORDER BY id ASC').all(_req.user.id)
    : db.prepare('SELECT * FROM devices ORDER BY id ASC').all();

  const evaluated = devices.map((dev) => {
    const history = db
      .prepare('SELECT * FROM maintenance_history WHERE device_id = ? ORDER BY id DESC')
      .all(dev.id);
    const recommendation = analyzeDeviceRecommendation(dev, history);
    return {
      device: dev,
      recommendation,
      recentRepairs: history.slice(0, 5),
    };
  });

  return res.json({ items: evaluated });
});

export default router;
