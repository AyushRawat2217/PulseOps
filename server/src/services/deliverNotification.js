import { transaction } from '../config/db.js'
import { getNotificationForDelivery, saveDelivery } from '../repositories/notifications.js'
import { log } from '../utils/log.js'

function message(notification, config) {
  const to = { name: '', address: notification.owner_email }
  const from = config.smtp.from
  if (notification.notification_type === 'TEST') {
    return { to, from, subject: 'PulseOps test notification', text: 'Your PulseOps workspace can send email alerts.' }
  }
  const outage = notification.notification_type === 'OUTAGE'
  const subject = `${notification.is_synthetic ? '[Simulated] ' : ''}${outage ? 'Service down' : 'Service recovered'} — ${notification.monitor_name}`
  const detail = outage
    ? `Detected at: ${notification.detected_at.toISOString()}\nReason: ${notification.outage_reason}`
    : `Recovered at: ${notification.resolved_at.toISOString()}`
  return {
    to, from, subject,
    text: `${subject}\n\n${detail}\n\nIncident ID: ${notification.incident_id}\n${config.clientOrigin}${notification.is_synthetic ? '/app/playground' : `/app/incidents/${notification.incident_id}`}`,
  }
}

export async function deliverNotification(db, id, { mailer, config, publish, finalAttempt }) {
  const delivery = await transaction(db, async (client) => {
    const record = await getNotificationForDelivery(client, id)
    if (record?.status !== 'PENDING') return

    if (config.smtp.approvedRecipients && !config.smtp.approvedRecipients.has(record.owner_email)) {
      await saveDelivery(client, id, 'SKIPPED', 'This account email is not approved for production delivery.', record.owner_email)
      return { userId: record.user_id, status: 'SKIPPED', temporary: false }
    }

    let status = 'SENT'
    let failure
    let temporary = false
    try {
      const sent = await mailer.sendMail(message(record, config))
      if (!sent.accepted?.length) throw Object.assign(new Error('SMTP rejected the recipient.'), { responseCode: 550 })
    } catch (error) {
      temporary = !finalAttempt && !(error.responseCode >= 500)
      status = temporary ? 'PENDING' : 'FAILED'
      failure = 'The SMTP server did not accept the message.'
    }
    await saveDelivery(client, id, status, failure, record.owner_email)
    return { userId: record.user_id, status, temporary }
  })

  if (!delivery) return
  const { userId, status, temporary } = delivery
  log(status === 'SENT' ? 'info' : 'warn', 'notification.delivery', { notificationId: id, status })
  await publish(userId, 'notification:updated', { notificationId: id, status })
  if (temporary) throw new Error('Temporary SMTP failure.')
}
