import { Server } from 'socket.io'
import { connectRedis } from '../config/redis.js'
import { eventChannel } from '../queues/jobs.js'
import { sessionCookieName } from '../middleware/session.js'
import { createAuthService } from '../services/auth.js'
import { log } from '../utils/log.js'

export function configureSockets(server, db, config, channelName = eventChannel) {
  const auth = createAuthService(db, config)
  const subscriber = connectRedis(config.redisUrl, { worker: true })
  const cookiePrefix = `${sessionCookieName(config)}=`
  const io = new Server(server, {
    cors: { origin: config.clientOrigin, credentials: true },
    allowRequest(req, allow) {
      const { origin } = req.headers
      allow(null, (!origin || origin === config.clientOrigin) && req.headers['sec-fetch-site'] !== 'cross-site')
    },
  })

  io.use(async (socket, next) => {
    const cookie = socket.request.headers.cookie?.split(';').map((value) => value.trim()).find((value) => value.startsWith(cookiePrefix))
    try {
      if (!cookie) throw new Error('Missing session cookie.')
      socket.data.session = await auth.verify(cookie.slice(cookiePrefix.length))
      next()
    } catch {
      next(new Error('Sign in to receive realtime updates.'))
    }
  })

  io.on('connection', (socket) => {
    const { user, sessionId, expiresAt } = socket.data.session
    socket.join(`account:${user.id}`)
    socket.join(`session:${sessionId}`)
    const timer = setTimeout(() => socket.disconnect(true), Math.max(0, expiresAt - Date.now()))
    timer.unref()
    socket.once('disconnect', () => clearTimeout(timer))
  })

  subscriber.subscribe(channelName).catch((error) => log('error', 'events.subscribe_failed', { code: error.code || error.name }))
  subscriber.on('message', (channel, body) => {
    if (channel !== channelName) return
    let event
    try {
      event = JSON.parse(body)
    } catch {
      return
    }
    const { userId, name, payload } = event
    if (name === 'session:revoked') {
      io.in(`session:${payload.sessionId}`).disconnectSockets(true)
    } else if (name === 'session:password-changed') {
      io.in(`account:${userId}`).disconnectSockets(true)
    } else if (/^(monitor|incident|notification):/.test(name)) {
      io.to(`account:${userId}`).emit(name, payload)
    }
  })
  return { io, subscriber }
}
