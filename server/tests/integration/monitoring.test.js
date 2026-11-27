import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { setTimeout as delay } from 'node:timers/promises'
import { QueueEvents, Worker } from 'bullmq'
import { io as connectSocket } from 'socket.io-client'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { migrate } from '../../database/migrate.js'
import { createApp } from '../../src/app.js'
import { createPool } from '../../src/config/db.js'
import { loadConfig } from '../../src/config/env.js'
import { createMailer } from '../../src/config/mail.js'
import { connectRedis } from '../../src/config/redis.js'
import { createQueues, jobId, monitoringQueue, notificationQueue } from '../../src/queues/jobs.js'
import { enqueueNotification } from '../../src/repositories/notifications.js'
import { deliverNotification } from '../../src/services/deliverNotification.js'
import { runFixture } from '../../src/services/playground.js'
import { processScheduledCheck } from '../../src/services/processCheck.js'
import { dispatchNext, scheduleDue } from '../../src/services/scheduling.js'
import { eventPublisher } from '../../src/sockets/events.js'
import { configureSockets } from '../../src/sockets/socketServer.js'

const databaseUrl = process.env.TEST_DATABASE_URL
const redisUrl = process.env.TEST_REDIS_URL
const prefix = `pulseops-test-${randomUUID()}`
const channel = `${prefix}:events`
const origin = 'http://localhost:5173'
const userEmails = [`owner-${randomUUID()}@example.test`, `other-${randomUUID()}@example.test`]

describe.skipIf(!databaseUrl || !redisUrl)('monitoring workflow with PostgreSQL and BullMQ', () => {
  let db, redis, workerRedis, config, queues, events, mailEvents, socketServer, httpServer, baseUrl, publish, mailer
  let checkWorker, mailWorker, firstSocket, secondSocket
  let owner, other, userId, monitorId, outcome = 'UP'
  let readCount = 0
  const received = []
  const otherReceived = []
  const smtpPort = process.env.TEST_SMTP_PORT

  function observation(monitor) {
    readCount++
    if (monitor.is_synthetic) return runFixture(monitor)
    const completedAt = new Date()
    return {
      startedAt: completedAt, completedAt, outcome, failureReason: outcome === 'UNEXPECTED_STATUS' ? 'Received HTTP 503.' : null,
      responseTimeMs: 110, httpStatus: outcome === 'UP' ? 200 : 503,
    }
  }

  function startCheckWorker(runCheck = observation) {
    return new Worker(monitoringQueue, (job) => processScheduledCheck(db, job.data.id, { runCheck, publish }), {
      connection: workerRedis, prefix, concurrency: 3,
    })
  }

  async function session(email) {
    const agent = request.agent(httpServer)
    const csrf = await agent.get('/api/v1/auth/csrf').expect(200)
    const submit = (method, path, body) => {
      const call = agent[method](`/api/v1${path}`).set('X-CSRF-Token', csrf.body.data.token).set('Origin', origin)
      return body === undefined ? call : call.send(body)
    }
    const secret = 'test-only integration password'
    const auth = await submit('post', '/auth/register', { email, name: 'Integration Test', password: secret, confirmPassword: secret }).expect(201)
    const sessionCookie = auth.headers['set-cookie'][0].split(';', 1)[0]
    return { agent, submit, sessionCookie, id: auth.body.data.user.id }
  }

  async function socket(cookie, records) {
    const client = connectSocket(baseUrl, { autoConnect: false, reconnection: false, extraHeaders: { Cookie: cookie, Origin: origin } })
    client.on('monitor:checked', (data) => records.push(data))
    const connected = new Promise((resolve, reject) => {
      client.once('connect', resolve)
      client.once('connect_error', reject)
    })
    client.connect()
    await connected
    return client
  }

  async function latestCheck(id = monitorId) {
    const { rows: [check] } = await db.query('SELECT * FROM scheduled_checks WHERE monitor_id = $1 ORDER BY scheduled_at DESC LIMIT 1', [id])
    return check
  }

  async function dispatchAll() {
    for (let index = 0; index < 20; index++) if (!await dispatchNext(db, queues)) return
    throw new Error('Unexpected test queue backlog.')
  }

  async function finishJob(type, id, queueEvents) {
    const job = await queues[type].getJob(jobId(type, id))
    expect(job).toBeTruthy()
    await job.waitUntilFinished(queueEvents, 10_000)
    return job
  }

  async function runDue(id = monitorId, synthetic = false) {
    await db.query('UPDATE monitors SET next_check_at = clock_timestamp() WHERE id = $1', [id])
    await scheduleDue(db, synthetic)
    const check = await latestCheck(id)
    await dispatchAll()
    await finishJob('MONITOR_CHECK', check.id, events)
    return check
  }

  beforeAll(async () => {
    if (databaseUrl === process.env.DATABASE_URL || !new URL(databaseUrl).pathname.endsWith('_test') || redisUrl === process.env.REDIS_URL) {
      throw new Error('Use dedicated PostgreSQL and Redis test environments.')
    }

    config = loadConfig({
      DATABASE_URL: databaseUrl, REDIS_URL: redisUrl, CLIENT_URL: origin, NODE_ENV: 'test',
      JWT_SECRET: randomUUID() + randomUUID(), PLAYGROUND_ENABLED: 'true', SMTP_PORT: smtpPort,
    })
    db = createPool(databaseUrl)
    await migrate(db)
    redis = connectRedis(redisUrl)
    workerRedis = connectRedis(redisUrl, { worker: true })
    await Promise.all([once(redis, 'ready'), once(workerRedis, 'ready')])
    queues = createQueues(redis, prefix)
    events = new QueueEvents(monitoringQueue, { connection: workerRedis, prefix })
    mailEvents = new QueueEvents(notificationQueue, { connection: workerRedis, prefix })
    await Promise.all([events.waitUntilReady(), mailEvents.waitUntilReady()])
    publish = eventPublisher(redis, channel)
    mailer = smtpPort ? createMailer(config) : { sendMail: vi.fn(async () => ({ accepted: ['local-test'] })) }

    httpServer = createServer(createApp({ db, config, redis, channel }))
    socketServer = configureSockets(httpServer, db, config, channel)
    await once(socketServer.subscriber, 'ready')
    httpServer.listen(0, '127.0.0.1')
    await once(httpServer, 'listening')
    baseUrl = `http://127.0.0.1:${httpServer.address().port}`

    owner = await session(userEmails[0])
    other = await session(userEmails[1])
    userId = owner.id
    firstSocket = await socket(owner.sessionCookie, received)
    secondSocket = await socket(other.sessionCookie, otherReceived)
    const created = await owner.submit('post', '/monitors', { name: 'Private endpoint name', url: 'https://example.com/private-health' }).expect(201)
    monitorId = created.body.data.monitor.id
  }, 12_000)

  afterAll(async () => {
    firstSocket?.disconnect()
    secondSocket?.disconnect()
    await checkWorker?.close()
    await mailWorker?.close()
    await events?.close()
    await mailEvents?.close()
    if (queues) for (const queue of Object.values(queues)) {
      await queue.obliterate({ force: true })
      await queue.close()
    }
    if (socketServer) {
      await socketServer.io.close()
      socketServer.subscriber.disconnect()
    }
    redis?.disconnect()
    workerRedis?.disconnect()
    mailer?.close?.()
    if (db) {
      await db.query(
        `DELETE FROM job_outbox WHERE (event_type = 'MONITOR_CHECK' AND entity_id IN (
           SELECT s.id FROM scheduled_checks s JOIN monitors m ON m.id = s.monitor_id JOIN users u ON u.id = m.user_id WHERE u.email = ANY($1)
         )) OR (event_type = 'SEND_NOTIFICATION' AND entity_id IN (
           SELECT n.id FROM notifications n JOIN users u ON u.id = n.user_id WHERE u.email = ANY($1)
         ))`,
        [userEmails],
      )
      await db.query('DELETE FROM users WHERE email = ANY($1)', [userEmails])
      await db.end()
    }
  }, 12_000)

  it('recovers undispatched jobs, persists one outage, delivers alerts, and publishes only public data', async () => {
    const route = `/monitors/${monitorId}`
    const slug = `status-${randomUUID()}`
    const draft = { slug, name: 'Example service status', components: [{ monitorId, publicName: 'Public API' }] }
    await other.submit('post', '/status-pages', draft).expect(422)
    const created = await owner.submit('post', '/status-pages', draft).expect(201)
    const pageId = created.body.data.page.id

    await request(httpServer).get(`/api/v1/public/status/${slug}`).expect(404)
    await other.submit('patch', `/status-pages/${pageId}`, { published: true }).expect(404)
    await owner.submit('patch', `/status-pages/${pageId}`, { published: true }).expect(200)

    expect((await Promise.all([scheduleDue(db), scheduleDue(db)])).reduce((total, count) => total + count)).toBe(1)
    const first = await latestCheck()
    await expect(dispatchNext(db, { MONITOR_CHECK: { add: vi.fn().mockRejectedValue(new Error('Redis unavailable')) } })).rejects.toThrow('Redis unavailable')
    const { rows: [pending] } = await db.query('SELECT dispatch_status FROM job_outbox WHERE entity_id = $1', [first.id])
    expect(pending.dispatch_status).toBe('PENDING')
    await dispatchAll()

    let failOnce = true
    checkWorker = startCheckWorker((monitor) => {
      if (failOnce) {
        failOnce = false
        throw new Error('Temporary check infrastructure error')
      }
      return observation(monitor)
    })
    const firstJob = await finishJob('MONITOR_CHECK', first.id, events)
    expect((await queues.MONITOR_CHECK.getJob(firstJob.id)).attemptsMade).toBe(2)
    expect((await owner.agent.get(`/api/v1${route}`).expect(200)).body.data.monitor.status).toBe('UP')

    outcome = 'UNEXPECTED_STATUS'
    await checkWorker.close()
    await other.submit('post', `${route}/check`).expect(404)
    const manual = await owner.submit('post', `${route}/check`).expect(202)
    await owner.submit('post', `${route}/check`).expect(429)
    await dispatchAll()
    checkWorker = startCheckWorker()
    await finishJob('MONITOR_CHECK', manual.body.data.scheduledCheckId, events)
    expect((await owner.agent.get(`/api/v1${route}`).expect(200)).body.data.monitor.status).toBe('UP')

    const failureCheck = await runDue()
    const countBeforeReplay = readCount
    await processScheduledCheck(db, failureCheck.id, { runCheck: observation })
    expect(readCount).toBe(countBeforeReplay)
    await runDue()
    const outages = await owner.agent.get('/api/v1/incidents').expect(200)
    expect(outages.body.data.incidents).toHaveLength(1)
    const { id: incidentId, durationSeconds } = outages.body.data.incidents[0]
    expect(durationSeconds).toBeNull()
    await other.agent.get(`/api/v1/incidents/${incidentId}`).expect(404)
    await owner.submit('post', `/incidents/${incidentId}/acknowledge`).expect(200)
    await owner.submit('post', `/incidents/${incidentId}/notes`, { message: 'Private operational note' }).expect(201)
    const incident = await owner.agent.get(`/api/v1/incidents/${incidentId}`).expect(200)
    expect(incident.body.data.timeline.map(({ type }) => type)).toEqual(['NOTE', 'ACKNOWLEDGED', 'OPENED'])

    const publicPage = await request(httpServer).get(`/api/v1/public/status/${slug}`).expect(200)
    expect(publicPage.body.data.page).toMatchObject({ overallStatus: 'Service Disruption', components: [{ name: 'Public API', status: 'DOWN' }] })
    for (const privateValue of ['Private endpoint name', 'private-health', 'Private operational note', userEmails[0], 'Received HTTP 503.']) {
      expect(publicPage.text).not.toContain(privateValue)
    }

    outcome = 'UP'
    await runDue()
    expect((await owner.agent.get(`/api/v1${route}`).expect(200)).body.data.monitor.status).toBe('DOWN')
    await runDue()
    const resolved = await owner.agent.get(`/api/v1/incidents/${incidentId}`).expect(200)
    expect(resolved.body.data.incident).toMatchObject({ status: 'RESOLVED', resolutionReason: 'RECOVERED', durationSeconds: expect.any(Number) })
    expect((await request(httpServer).get(`/api/v1/public/status/${slug}`).expect(200)).body.data.page.overallStatus).toBe('All Systems Operational')

    const { rows: alerts } = await db.query('SELECT id, notification_type FROM notifications WHERE incident_id = $1', [incidentId])
    expect(alerts.map(({ notification_type }) => notification_type).sort()).toEqual(['OUTAGE', 'RECOVERY'])
    await enqueueNotification(db, userId, incidentId, 'OUTAGE')
    const { rows: [deduplicated] } = await db.query('SELECT count(*)::int AS count FROM notifications WHERE incident_id = $1', [incidentId])
    expect(deduplicated.count).toBe(2)

    await dispatchAll()
    mailWorker = new Worker(notificationQueue, (job) => deliverNotification(db, job.data.id, {
      mailer, config, publish, finalAttempt: job.attemptsMade + 1 >= job.opts.attempts,
    }), { connection: workerRedis, prefix })
    for (const alert of alerts) await finishJob('SEND_NOTIFICATION', alert.id, mailEvents)

    const prefs = await owner.submit('patch', '/notifications/preferences', { recoveryAlertsEnabled: false }).expect(200)
    expect(prefs.body.data.preferences).toEqual({ outageAlertsEnabled: true, recoveryAlertsEnabled: false })
    const testMail = await owner.submit('post', '/notifications/test').expect(202)
    await owner.submit('post', '/notifications/test').expect(429)
    await dispatchAll()
    await finishJob('SEND_NOTIFICATION', testMail.body.data.notification.id, mailEvents)
    const delivered = await owner.agent.get('/api/v1/notifications').expect(200)
    expect(delivered.body.data.notifications).toHaveLength(3)
    expect(delivered.body.data.notifications.every((notice) => notice.status === 'SENT' && notice.recipient === userEmails[0])).toBe(true)

    const analytics = await owner.agent.get(`/api/v1${route}/analytics?range=1h`).expect(200)
    expect(analytics.body.data).toMatchObject({ successful: 3, failed: 3, uptime: 50, incidents: { total: 1, open: 0 } })
    expect(received.some((update) => update.monitorId === monitorId)).toBe(true)
    expect(otherReceived).toHaveLength(0)
    await owner.submit('patch', `/status-pages/${pageId}`, { published: false }).expect(200)
    await request(httpServer).get(`/api/v1/public/status/${slug}`).expect(404)
    await owner.submit('delete', `/status-pages/${pageId}`).expect(200)
  }, 30_000)

  it('skips paused and stale jobs, prevents overlap, and keeps playground observations private and separate', async () => {
    const route = `/monitors/${monitorId}`
    await db.query('UPDATE monitors SET next_check_at = clock_timestamp() WHERE id = $1', [monitorId])
    await scheduleDue(db)
    const stale = await latestCheck()
    await owner.submit('post', `${route}/pause`).expect(200)
    expect(await scheduleDue(db)).toBe(0)
    await dispatchAll()
    await finishJob('MONITOR_CHECK', stale.id, events)
    const { rows: [skipped] } = await db.query('SELECT processing_status FROM scheduled_checks WHERE id = $1', [stale.id])
    expect(skipped.processing_status).toBe('SKIPPED')

    await owner.submit('post', `${route}/resume`).expect(200)
    await scheduleDue(db)
    const check = await latestCheck()
    const slowCheck = vi.fn(async (monitor) => {
      await delay(100)
      return observation(monitor)
    })
    const overlap = await Promise.allSettled([
      processScheduledCheck(db, check.id, { runCheck: slowCheck }),
      processScheduledCheck(db, check.id, { runCheck: slowCheck }),
    ])
    expect(overlap.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected'])
    expect(slowCheck).toHaveBeenCalledTimes(1)

    await db.query('UPDATE monitors SET next_check_at = clock_timestamp() WHERE id = $1', [monitorId])
    await scheduleDue(db)
    const retry = await latestCheck()
    await expect(processScheduledCheck(db, retry.id, { runCheck: () => { throw new Error('Temporary') } })).rejects.toThrow('Temporary')
    const { rows: [missing] } = await db.query('SELECT count(*)::int AS count FROM check_results WHERE scheduled_check_id = $1', [retry.id])
    expect(missing.count).toBe(0)
    await processScheduledCheck(db, retry.id, { infrastructureFailure: true })
    const { rows: [failed] } = await db.query('SELECT outcome FROM check_results WHERE scheduled_check_id = $1', [retry.id])
    expect(failed.outcome).toBe('INTERNAL_ERROR')

    const reportBefore = await owner.agent.get('/api/v1/analytics/overview?range=1h').expect(200)
    const fixture = await owner.submit('post', '/playground').expect(201)
    const fixtureId = fixture.body.data.monitor.id
    await owner.agent.get(`/api/v1/monitors/${fixtureId}`).expect(404)
    await owner.submit('patch', '/playground', { scenario: 'HTTP_500' }).expect(200)
    await runDue(fixtureId, true)
    await runDue(fixtureId, true)
    const synthetic = await owner.agent.get('/api/v1/playground').expect(200)
    expect(synthetic.body.data).toMatchObject({ monitor: { status: 'DOWN' }, incidents: [{ status: 'OPEN' }] })
    const otherFixture = await other.agent.get('/api/v1/playground').expect(200)
    expect(otherFixture.body.data.monitor).toBeNull()
    const reportAfter = await owner.agent.get('/api/v1/analytics/overview?range=1h').expect(200)
    expect(reportAfter.body.data.totalChecks).toBe(reportBefore.body.data.totalChecks)
    await owner.submit('patch', '/playground', { scenario: 'RECOVERED' }).expect(200)
    await runDue(fixtureId, true)
    await runDue(fixtureId, true)
    const recovered = await owner.agent.get('/api/v1/playground').expect(200)
    expect(recovered.body.data).toMatchObject({ monitor: { status: 'UP' }, incidents: [{ status: 'RESOLVED' }] })
  }, 30_000)
})
