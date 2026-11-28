import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true })

function integer(value, fallback, name, min, max) {
  const result = Number(value || fallback)
  if (!Number.isInteger(result) || result < min || result > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}.`)
  }
  return result
}

export function loadConfig(env = process.env) {
  if (env.JWT_SECRET?.length < 32 || !env.JWT_SECRET) throw new Error('Set JWT_SECRET to a unique random secret of at least 32 characters.')
  if (!env.DATABASE_URL) throw new Error('Set DATABASE_URL in server/.env.')
  const production = env.NODE_ENV === 'production'
  const clientOrigin = new URL(env.CLIENT_URL || env.RENDER_EXTERNAL_URL || 'http://localhost:5173').origin
  if (production && !clientOrigin.startsWith('https://')) throw new Error('CLIENT_URL must use HTTPS in production.')

  const allowed = env.MONITOR_ALLOWED_ORIGINS?.split(',').map((value) => value.trim()).filter(Boolean)
  const allowedOrigins = allowed?.length || production
    ? new Set((allowed ?? []).map((value) => new URL(value).origin)) : null

  return {
    production,
    allowedOrigins,
    playgroundEnabled: !production && env.PLAYGROUND_ENABLED === 'true',
    port: integer(env.PORT, 3000, 'PORT', 1, 65535),
    trustProxyHops: integer(env.TRUST_PROXY_HOPS, 0, 'TRUST_PROXY_HOPS', 0, 5),
    databaseUrl: env.DATABASE_URL,
    redisUrl: env.REDIS_URL || 'redis://127.0.0.1:6379/0',
    jwtSecret: env.JWT_SECRET,
    clientOrigin,
    maxMonitors: integer(env.MAX_MONITORS_PER_USER, 20, 'MAX_MONITORS_PER_USER', 1, 100),
    workerConcurrency: integer(env.WORKER_CONCURRENCY, 5, 'WORKER_CONCURRENCY', 1, 20),
    retentionDays: integer(env.CHECK_RESULT_RETENTION_DAYS, 30, 'CHECK_RESULT_RETENTION_DAYS', 30, 365),
    smtp: {
      host: env.SMTP_HOST || '127.0.0.1',
      port: integer(env.SMTP_PORT, 1025, 'SMTP_PORT', 1, 65535),
      user: env.SMTP_USER,
      password: env.SMTP_PASSWORD,
      approvedRecipients: production
        ? new Set((env.SMTP_APPROVED_RECIPIENTS || '').split(',').map((value) => value.trim().toLowerCase()).filter(Boolean))
        : null,
      from: env.SMTP_FROM || 'PulseOps <pulseops@example.test>',
    },
  }
}
