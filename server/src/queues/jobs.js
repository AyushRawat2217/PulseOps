import { Queue } from 'bullmq'

export const monitoringQueue = 'monitor-checks'
export const notificationQueue = 'notifications'
export const eventChannel = 'pulseops:events'
export const retry = { attempts: 6, backoff: { type: 'exponential', delay: 2000 } }

export function createQueues(connection, prefix = 'pulseops') {
  const options = {
    connection, prefix,
    defaultJobOptions: {
      ...retry,
      removeOnComplete: { age: 86_400, count: 50_000 },
      removeOnFail: { age: 604_800, count: 5000 },
    },
  }
  return {
    MONITOR_CHECK: new Queue(monitoringQueue, options),
    SEND_NOTIFICATION: new Queue(notificationQueue, options),
  }
}

export function jobId(type, entityId) {
  return `${type.toLowerCase()}-${entityId}`
}
