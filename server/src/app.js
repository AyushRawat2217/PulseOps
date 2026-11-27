import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { csrfProtection } from './middleware/csrf.js'
import { validate } from './middleware/validate.js'
import { rangeInput } from './validators/analytics.js'
import { analyticsService } from './services/analytics.js'
import { requestLimit } from './middleware/rateLimit.js'
import { sessionCookies } from './middleware/session.js'
import { authRoutes } from './routes/auth.js'
import { incidentRoutes } from './routes/incidents.js'
import { notificationRoutes } from './routes/notifications.js'
import { incidentService } from './services/incidents.js'
import { eventPublisher } from './sockets/events.js'
import { playgroundRoutes } from './routes/playground.js'
import { publicStatusRoutes, statusPageRoutes } from './routes/statusPages.js'
import { playgroundService } from './services/playground.js'
import { statusPageService } from './services/statusPages.js'
import { monitorRoutes } from './routes/monitors.js'
import { createAuthService } from './services/auth.js'
import { monitorService } from './services/monitors.js'
import { ApiError, handleError, success } from './utils/http.js'
import { log } from './utils/log.js'

export function createApp({ db, config, redis, channel }) {
  const app = express()
  const api = express.Router()
  const auth = createAuthService(db, config)
  const cookies = sessionCookies(config, auth)
  const csrf = csrfProtection(config)
  const monitors = monitorService(db, config)
  const analytics = analyticsService(db)
  const statusPages = statusPageService(db)
  const publish = eventPublisher(redis, channel)

  app.disable('x-powered-by')
  if (config.trustProxyHops > 0) app.set('trust proxy', config.trustProxyHops)
  app.use(helmet({ strictTransportSecurity: config.production ? undefined : false }))
  api.use((req, res, next) => {
    req.id = randomUUID()
    res.set('X-Request-Id', req.id)
    res.set('Cache-Control', 'no-store')
    const start = performance.now()
    res.on('finish', () => log('info', 'api.request', {
      requestId: req.id, method: req.method, route: req.route ? `${req.baseUrl}${req.route.path}` : '/api/v1', status: res.statusCode,
      durationMs: Math.round(performance.now() - start),
    }))
    next()
  })
  api.use(cors({
    origin: (origin, callback) => callback(null, origin === config.clientOrigin),
    credentials: true,
    allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
  }))
  api.get('/health', (req, res) => success(res, { status: 'alive' }))
  api.get('/ready', async (req, res) => {
    try {
      await Promise.all([db.query('SELECT 1'), redis?.ping()])
      success(res, { status: 'ready' })
    } catch {
      throw new ApiError(503, 'NOT_READY', 'A required dependency is unavailable.')
    }
  })
  api.use(requestLimit(60_000, 180))
  api.use(express.json({ limit: '16kb' }), cookieParser(), csrf.verify)
  api.use('/auth', authRoutes(auth, cookies, csrf, publish, config))
  api.use('/monitors', monitorRoutes(monitors, cookies.authenticate, db, analytics))
  api.use('/incidents', incidentRoutes(incidentService(db, publish), cookies.authenticate))
  api.use('/notifications', notificationRoutes(db, cookies.authenticate))
  api.use('/status-pages', statusPageRoutes(statusPages, cookies.authenticate))
  api.use('/public/status', publicStatusRoutes(statusPages))
  if (config.playgroundEnabled) api.use('/playground', playgroundRoutes(playgroundService(db, analytics), cookies.authenticate))
  api.get('/dashboard/summary', cookies.authenticate, rangeInput, validate, async (req, res) => {
    const [counts, metrics] = await Promise.all([
      monitors.counts(req.user.id),
      analytics.overview(req.user.id, null, req.input.range),
    ])
    success(res, { counts, metrics })
  })
  api.get('/dashboard/activity', cookies.authenticate, async (req, res) => {
    success(res, { activity: await analytics.activity(req.user.id) })
  })
  api.get('/analytics/overview', cookies.authenticate, rangeInput, validate, async (req, res) => {
    success(res, await analytics.overview(req.user.id, null, req.input.range))
  })
  api.use(() => { throw new ApiError(404, 'NOT_FOUND', 'API route not found.') })
  app.use('/api/v1', api)
  app.use('/api', () => { throw new ApiError(404, 'NOT_FOUND', 'API route not found.') })

  if (config.production) {
    const dist = fileURLToPath(new URL('../../client/dist/', import.meta.url))
    app.use(express.static(dist))
    app.get('/{*path}', (req, res) => res.sendFile('index.html', { root: dist }))
  }

  app.use(handleError)
  return app
}
