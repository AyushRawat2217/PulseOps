import { Worker } from 'bullmq'
import { createPool } from '../config/db.js'
import { loadConfig } from '../config/env.js'
import { createMailer } from '../config/mail.js'
import { connectRedis } from '../config/redis.js'
import { monitoringQueue, notificationQueue } from '../queues/jobs.js'
import { eventPublisher } from '../sockets/events.js'
import { checkHttp } from '../services/checkHttp.js'
import { deliverNotification } from '../services/deliverNotification.js'
import { runFixture } from '../services/playground.js'
import { processScheduledCheck } from '../services/processCheck.js'
import { log } from '../utils/log.js'

const config = loadConfig()
const db = createPool(config.databaseUrl)
const connection = connectRedis(config.redisUrl, { worker: true })
const eventConnection = connectRedis(config.redisUrl)
const publish = eventPublisher(eventConnection)
const mailer = createMailer(config)
const options = { connection, prefix: 'pulseops' }
const workers = [
  new Worker(monitoringQueue, async (job) => {
    try {
      await processScheduledCheck(db, job.data.id, {
        publish,
        runCheck: (monitor) => monitor.is_synthetic && config.playgroundEnabled
          ? runFixture(monitor) : checkHttp(monitor, { allowedOrigins: config.allowedOrigins }),
      })
    } catch (error) {
      if (job.attemptsMade + 1 >= job.opts.attempts) {
        await processScheduledCheck(db, job.data.id, { publish, infrastructureFailure: true })
      }
      throw error
    }
  }, { ...options, concurrency: config.workerConcurrency }),
  new Worker(notificationQueue, (job) => deliverNotification(db, job.data.id, {
    mailer, config, publish, finalAttempt: job.attemptsMade + 1 >= job.opts.attempts,
  }), { ...options, concurrency: 2 }),
]

for (const worker of workers) {
  worker.on('error', (error) => log('error', 'worker.error', { queue: worker.name, code: error.code || error.name }))
  worker.on('failed', (job, error) => {
    log('warn', 'worker.job_failed', { queue: worker.name, jobId: job?.id, entityId: job?.data.id, attempts: job?.attemptsMade, code: error.code || error.name })
  })
}
log('info', 'worker.started', { concurrency: config.workerConcurrency })

async function stop() {
  await Promise.all(workers.map((worker) => worker.close()))
  mailer.close()
  connection.disconnect()
  eventConnection.disconnect()
  await db.end()
}
process.once('SIGTERM', stop)
process.once('SIGINT', stop)
