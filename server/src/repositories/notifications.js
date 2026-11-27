import { randomUUID } from 'node:crypto'
import { recordJob } from './jobs.js'

const preferenceFields = 'outage_alerts_enabled AS "outageAlertsEnabled", recovery_alerts_enabled AS "recoveryAlertsEnabled"'

export async function notificationPreferences(db, userId) {
  const { rows } = await db.query(`SELECT ${preferenceFields} FROM notification_preferences WHERE user_id = $1`, [userId])
  return rows[0] ?? { outageAlertsEnabled: true, recoveryAlertsEnabled: true }
}

export async function saveNotificationPreferences(db, userId, input) {
  const { rows } = await db.query(
    `INSERT INTO notification_preferences(user_id, outage_alerts_enabled, recovery_alerts_enabled)
     VALUES ($1, coalesce($2, true), coalesce($3, true))
     ON CONFLICT (user_id) DO UPDATE SET
       outage_alerts_enabled = coalesce($2, notification_preferences.outage_alerts_enabled),
       recovery_alerts_enabled = coalesce($3, notification_preferences.recovery_alerts_enabled),
       updated_at = now() RETURNING ${preferenceFields}`,
    [userId, input.outageAlertsEnabled, input.recoveryAlertsEnabled],
  )
  return rows[0]
}

export async function enqueueNotification(db, userId, incidentId, type) {
  const preferences = await notificationPreferences(db, userId)
  const enabled = type === 'TEST' || (type === 'OUTAGE' ? preferences.outageAlertsEnabled : preferences.recoveryAlertsEnabled)
  const key = incidentId ? `${incidentId}-${type}` : `test-${randomUUID()}`
  const { rows: [notification] } = await db.query(
    `INSERT INTO notifications(user_id, incident_id, event_key, notification_type, recipient, status)
     SELECT id, $2, $3, $4, email, $5 FROM users WHERE id = $1
     ON CONFLICT (event_key) DO NOTHING RETURNING id, status`,
    [userId, incidentId, key, type, enabled ? 'PENDING' : 'SKIPPED'],
  )
  if (notification && enabled) await recordJob(db, 'SEND_NOTIFICATION', notification.id)
  return notification
}

export async function getNotificationForDelivery(db, id) {
  const { rows } = await db.query(
    `SELECT n.*, u.email AS owner_email, i.title, i.detected_at, i.resolved_at, i.failure_reason AS outage_reason, m.name AS monitor_name, m.is_synthetic
     FROM notifications n JOIN users u ON u.id = n.user_id
     LEFT JOIN incidents i ON i.id = n.incident_id LEFT JOIN monitors m ON m.id = i.monitor_id
     WHERE n.id = $1 FOR UPDATE OF n`,
    [id],
  )
  return rows[0]
}

export async function saveDelivery(db, id, status, reason, recipient) {
  await db.query(
    `UPDATE notifications SET status = $2, attempts = attempts + CASE WHEN $2 = 'SKIPPED' THEN 0 ELSE 1 END, failure_reason = $3, recipient = $4,
       sent_at = CASE WHEN $2 = 'SENT' THEN now() END WHERE id = $1`,
    [id, status, reason, recipient],
  )
}

export async function listNotifications(db, userId, { page = 1, limit = 20 } = {}) {
  const [records, count] = await Promise.all([
    db.query(
      `SELECT n.id, n.incident_id AS "incidentId", notification_type AS type, recipient, n.status, attempts,
         coalesce(m.is_synthetic, false) AS synthetic,
         sent_at AS "sentAt", n.failure_reason AS "failureReason", n.created_at AS "createdAt"
       FROM notifications n LEFT JOIN incidents i ON i.id = n.incident_id LEFT JOIN monitors m ON m.id = i.monitor_id
       WHERE n.user_id = $1 ORDER BY n.created_at DESC, n.id LIMIT $2 OFFSET $3`,
      [userId, limit, (page - 1) * limit],
    ),
    db.query('SELECT count(*)::int AS total FROM notifications WHERE user_id = $1', [userId]),
  ])
  return { notifications: records.rows, pagination: { page, limit, total: count.rows[0].total } }
}
