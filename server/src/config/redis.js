import Redis from 'ioredis'
import { log } from '../utils/log.js'

export function connectRedis(url, { worker = false } = {}) {
  const connection = new Redis(url, {
    connectTimeout: 2000,
    enableOfflineQueue: worker,
    maxRetriesPerRequest: worker ? null : 0,
    ...(worker ? {} : { commandTimeout: 2500 }),
    retryStrategy: (attempt) => Math.min(attempt * 200, 3000),
  })
  connection.on('error', (error) => log('warn', 'redis.connection', { code: error.code || error.name }))
  return connection
}
