import { Router } from 'express'
import { body } from 'express-validator'
import { transaction } from '../config/db.js'
import { validate } from '../middleware/validate.js'
import { enqueueNotification, listNotifications, notificationPreferences, saveNotificationPreferences } from '../repositories/notifications.js'
import { ApiError, success } from '../utils/http.js'
import { paginationInput } from '../validators/pagination.js'

const preferencesInput = ['outageAlertsEnabled', 'recoveryAlertsEnabled'].map((field) =>
  body(field).optional().isBoolean({ strict: true }).withMessage('Alert preferences must be true or false.'),
)

export function notificationRoutes(db, authenticate) {
  const router = Router()
  router.use(authenticate)
  router.get('/', paginationInput, validate, async (req, res) => {
    success(res, await listNotifications(db, req.user.id, req.input))
  })
  router.get('/preferences', async (req, res) => {
    success(res, { preferences: await notificationPreferences(db, req.user.id) })
  })
  router.patch('/preferences', preferencesInput, validate, async (req, res) => {
    if (!Object.keys(req.input).length) throw new ApiError(422, 'EMPTY_UPDATE', 'Provide at least one alert preference.')
    success(res, { preferences: await saveNotificationPreferences(db, req.user.id, req.input) })
  })
  router.post('/test', async (req, res) => {
    const notification = await transaction(db, async (client) => {
      await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [req.user.id])
      const { rows: [recent] } = await client.query(
        "SELECT 1 FROM notifications WHERE user_id = $1 AND notification_type = 'TEST' AND created_at > now() - interval '1 minute' LIMIT 1",
        [req.user.id],
      )
      if (recent) throw new ApiError(429, 'RATE_LIMITED', 'Wait one minute before requesting another test email.')
      return enqueueNotification(client, req.user.id, null, 'TEST')
    })
    success(res, { notification }, 202, 'Test notification queued.')
  })
  return router
}
