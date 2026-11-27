import { randomUUID } from 'node:crypto'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { migrate } from '../../database/migrate.js'
import { createApp } from '../../src/app.js'
import { createPool } from '../../src/config/db.js'
import { loadConfig } from '../../src/config/env.js'

const testDatabase = process.env.TEST_DATABASE_URL
const origin = 'http://localhost:5173'
const password = 'local test password only'
const owner = { name: 'Test Owner', email: `owner-${randomUUID()}@example.test`, password, confirmPassword: password }
const outsider = { ...owner, name: 'Test Outsider', email: `outsider-${randomUUID()}@example.test` }
const endpoint = { name: 'Sample Endpoint', url: 'https://example.com/health' }

describe.skipIf(!testDatabase)('authenticated account and monitor API', () => {
  let db
  let app

  async function session() {
    const agent = request.agent(app)
    const { body } = await agent.get('/api/v1/auth/csrf').expect(200)
    return {
      agent,
      submit(method, path, payload) {
        const call = agent[method](`/api/v1${path}`).set('Origin', origin).set('X-CSRF-Token', body.data.token)
        return payload === undefined ? call : call.send(payload)
      },
    }
  }

  beforeAll(async () => {
    const databaseName = new URL(testDatabase).pathname
    if (testDatabase === process.env.DATABASE_URL || !databaseName.endsWith('_test')) {
      throw new Error('Use a separate database whose name ends with _test.')
    }
    const config = loadConfig({
      DATABASE_URL: testDatabase, NODE_ENV: 'test', CLIENT_URL: origin,
      JWT_SECRET: randomUUID() + randomUUID(), MAX_MONITORS_PER_USER: '2',
    })
    db = createPool(testDatabase)
    await migrate(db)
    app = createApp({ db, config })
  })

  afterAll(async () => {
    if (!db) return
    try {
      await db.query('DELETE FROM users WHERE email = ANY($1)', [[owner.email, outsider.email]])
    } finally {
      await db.end()
    }
  })

  it('reports health and readiness and returns standard auth and CSRF errors', async () => {
    await request(app).get('/api/v1/health').expect(200, { success: true, data: { status: 'alive' } })
    await request(app).get('/api/v1/ready').expect(200)
    await request(app).get('/api/v1/monitors').expect(401)
    const denied = await request(app).post('/api/v1/auth/register').send(owner).expect(403)
    expect(denied.body.error.code).toBe('INVALID_CSRF_TOKEN')
    const { agent } = await session()
    await agent.post('/api/v1/auth/register').set('Origin', 'https://other.example').send(owner).expect(403)
  })

  it('registers, signs in, isolates monitor records, and supports configuration and account changes', async () => {
    const first = await session()
    const second = await session()
    const registered = await first.submit('post', '/auth/register', owner).expect(201)
    expect(registered.headers['set-cookie'][0]).toMatch(/HttpOnly.*SameSite=Lax/)
    expect(registered.body.data.user.passwordHash).toBeUndefined()
    await second.submit('post', '/auth/register', outsider).expect(201)
    await second.submit('post', '/auth/login', { email: outsider.email, password: 'wrong' }).expect(401)
    await first.submit('post', '/auth/logout').expect(200)
    await first.agent.get('/api/v1/auth/me').expect(401)
    await first.submit('post', '/auth/login', { email: owner.email, password }).expect(200)

    await first.submit('post', '/monitors', { ...endpoint, intervalSeconds: 15 }).expect(422)
    await first.submit('post', '/monitors', { ...endpoint, url: 'http://127.0.0.1/' }).expect(422)
    const created = await first.submit('post', '/monitors', { ...endpoint, latencyThresholdMs: 500 }).expect(201)
    const monitor = created.body.data.monitor
    expect(monitor.status).toBe('PENDING')
    expect(monitor.nextCheckAt).toBeTruthy()
    const route = `/monitors/${monitor.id}`
    await second.agent.get(`/api/v1${route}`).expect(404)
    await second.submit('patch', route, { name: 'Changed' }).expect(404)
    await second.submit('delete', route).expect(404)

    const edited = await first.submit('patch', route, { name: 'Gateway', intervalSeconds: 300, latencyThresholdMs: null }).expect(200)
    expect(edited.body.data.monitor).toMatchObject({ name: 'Gateway', intervalSeconds: 300, latencyThresholdMs: null })
    const paused = await first.submit('post', `${route}/pause`).expect(200)
    expect(paused.body.data.monitor).toMatchObject({ status: 'PAUSED', nextCheckAt: null })
    const resumed = await first.submit('post', `${route}/resume`).expect(200)
    expect(resumed.body.data.monitor.status).toBe('PENDING')
    const creations = await Promise.all(['Second', 'Third'].map((name) => first.submit('post', '/monitors', { ...endpoint, name })))
    expect(creations.map(({ status }) => status).sort()).toEqual([201, 409])

    const filtered = await first.agent.get('/api/v1/monitors?search=gate&status=PENDING&page=1&limit=1').expect(200)
    expect(filtered.body.data).toMatchObject({ monitors: [{ id: monitor.id }], pagination: { page: 1, limit: 1, total: 1 } })
    const summary = await first.agent.get('/api/v1/dashboard/summary').expect(200)
    expect(summary.body.data.counts.active).toBe(2)
    await first.submit('delete', route).expect(200)
    await first.agent.get(`/api/v1${route}`).expect(404)

    const profile = await first.submit('patch', '/auth/profile', { name: 'Updated Owner' }).expect(200)
    expect(profile.body.data.user.name).toBe('Updated Owner')
    await first.submit('patch', '/auth/password', { currentPassword: password, password: 'a new local test password' }).expect(200)
    await first.agent.get('/api/v1/auth/me').expect(200)
    await first.submit('post', '/auth/login', { email: owner.email, password }).expect(401)
  }, 20_000)
})
