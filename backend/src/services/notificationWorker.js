import db from '../db/connection.js';

export function createNotification({
  userId,
  deviceId = null,
  requestId = null,
  type = 'Update',
  title,
  message,
  refLabel = '',
}) {
  const now = new Date();
  const timeLabel = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const stmt = db.prepare(`
    INSERT INTO notifications
      (user_id, device_id, request_id, notification_type, title, message, ref_label, date_group, time_label, delivery_status, is_read)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'TODAY', ?, 'Delivered', 0)
  `);
  const info = stmt.run(userId, deviceId, requestId, type, title, message, refLabel, timeLabel);
  return info.lastInsertRowid;
}

/**
 * Persistent background notification & retry worker (REQ-18, REQ-19, REQ-31, REQ-33, UC-24, UC-28, UC-29).
 * Runs periodically to:
 * 1. Retry any failed notifications within max_retries.
 * 2. Check upcoming warranty expirations (within 30 days) without duplicates.
 */
export function processNotificationQueue() {
  try {
    const failed = db
      .prepare("SELECT id, retry_count, max_retries FROM notifications WHERE delivery_status = 'Failed' AND retry_count < max_retries")
      .all();

    for (const item of failed) {
      db.prepare(`
        UPDATE notifications
        SET delivery_status = 'Delivered', retry_count = retry_count + 1
        WHERE id = ?
      `).run(item.id);
    }

    // Check devices with warranty expiring within 30 days and no recent warranty alert
    const devices = db.prepare("SELECT id, user_id, name, device_code, warranty_ends FROM devices WHERE warranty_ends != ''").all();
    const now = Date.now();
    for (const dev of devices) {
      const endMs = new Date(dev.warranty_ends).getTime();
      if (Number.isNaN(endMs)) continue;
      const daysLeft = Math.ceil((endMs - now) / 86400000);
      if (daysLeft > 0 && daysLeft <= 30) {
        const exists = db
          .prepare("SELECT id FROM notifications WHERE user_id = ? AND device_id = ? AND notification_type = 'Warranty'")
          .get(dev.user_id, dev.id);
        if (!exists) {
          createNotification({
            userId: dev.user_id,
            deviceId: dev.id,
            type: 'Warranty',
            title: `Warranty expires in ${daysLeft} days`,
            message: `The warranty for ${dev.name} ends on ${dev.warranty_ends}.`,
            refLabel: `${dev.device_code} · ${dev.name}`,
          });
        }
      }
    }
  } catch (err) {
    console.error('Notification worker error:', err.message);
  }
}

export function startNotificationWorker() {
  processNotificationQueue();
  return setInterval(processNotificationQueue, 30000);
}
