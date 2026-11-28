import express from 'express';
import db from '../db/connection.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

// GET /api/notifications (P14_NOTIFICATIONS)
router.get('/', authenticate, (req, res) => {
  const { unreadOnly = 'false', type = '' } = req.query;

  const allUserNotifs = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC')
    .all(req.user.id);

  const unreadCount = allUserNotifs.filter((n) => n.is_read === 0).length;

  const typeCounts = {
    'All types': allUserNotifs.length,
    Confirmation: allUserNotifs.filter((n) => n.notification_type === 'Confirmation').length,
    Assignment: allUserNotifs.filter((n) => n.notification_type === 'Assignment').length,
    Update: allUserNotifs.filter((n) => n.notification_type === 'Update').length,
    Reminder: allUserNotifs.filter((n) => n.notification_type === 'Reminder').length,
    Warranty: allUserNotifs.filter((n) => n.notification_type === 'Warranty').length,
  };

  let filtered = allUserNotifs;
  if (unreadOnly === 'true') {
    filtered = filtered.filter((n) => n.is_read === 0);
  }
  if (type && type !== 'All types') {
    filtered = filtered.filter((n) => n.notification_type === type);
  }

  return res.json({
    items: filtered,
    unreadCount,
    typeCounts,
  });
});

// PATCH /api/notifications/read-all
router.patch('/read-all', authenticate, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user.id);
  return res.json({ message: 'All notifications marked as read.' });
});

// PATCH /api/notifications/:id/read
router.patch('/:id/read', authenticate, (req, res) => {
  const notif = db.prepare('SELECT * FROM notifications WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!notif) return res.status(404).json({ error: 'Notification not found.' });
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(notif.id);
  return res.json({ message: 'Marked as read.' });
});

// POST /api/notifications/:id/retry (UC-29)
router.post('/:id/retry', authenticate, (req, res) => {
  const notif = db.prepare('SELECT * FROM notifications WHERE id = ?').get(req.params.id);
  if (!notif) return res.status(404).json({ error: 'Notification not found.' });
  db.prepare("UPDATE notifications SET delivery_status = 'Delivered', retry_count = retry_count + 1 WHERE id = ?").run(notif.id);
  return res.json({ message: 'Notification re-sent successfully.' });
});

export default router;
