import { setTimeout as delay } from 'node:timers/promises'
import { createPool } from '../config/db.js'
import { loadConfig } from '../config/env.js'
import { connectRedis } from '../config/redis.js'
import { expireQueuedChecks } from '../repositories/jobs.js'
import { cleanExpiredRecords } from '../repositories/retention.js'
import { createQueues } from '../queues/jobs.js'
import { dispatchNext, scheduleDue } from '../services/scheduling.js'
import { log } from '../utils/log.js'

const config = loadConfig()
const db = createPool(config.databaseUrl)
const redis = connectRedis(config.redisUrl)
const queues = createQueues(redis)
const stop = new AbortController()
process.once('SIGTERM', () => stop.abort())
process.once('SIGINT', () => stop.abort())

let lastCleanup = 0
log('info', 'scheduler.started')
try {
  while (!stop.signal.aborted) {
    try {
      await expireQueuedChecks(db)
      const count = await scheduleDue(db, config.playgroundEnabled)
      if (count) log('info', 'scheduler.scheduled', { count })

      if (Date.now() - lastCleanup >= 60_000) {
        await cleanExpiredRecords(db, config.retentionDays)
        lastCleanup = Date.now()
      }
      for (let index = 0; index < 100 && !stop.signal.aborted; index++) {
        if (!await dispatchNext(db, queues)) break
      }
    } catch (error) {
      log('warn', 'scheduler.tick_failed', { code: error.code || error.name })
    }
    await delay(1000, undefined, { signal: stop.signal })
  }
} catch (error) {
  if (error.name !== 'AbortError') throw error
} finally {
  await Promise.all(Object.values(queues).map((queue) => queue.close()))
  redis.disconnect()
  await db.end()
}
