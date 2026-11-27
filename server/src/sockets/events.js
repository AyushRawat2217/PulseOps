import { eventChannel } from '../queues/jobs.js'
import { log } from '../utils/log.js'

export function eventPublisher(redis, channel = eventChannel) {
  return async (userId, name, payload) => {
    if (!redis) return
    try {
      await redis.publish(channel, JSON.stringify({ userId, name, payload }))
    } catch (error) {
      log('warn', 'events.publish_failed', { name, code: error.code || error.name })
    }
  }
}
