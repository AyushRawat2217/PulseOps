import { randomUUID } from 'node:crypto'
import request from 'supertest'
import { expect, it } from 'vitest'
import { createApp } from '../../src/app.js'
import { loadConfig } from '../../src/config/env.js'

it('limits each proxied client separately using the configured proxy hop', async () => {
  const config = loadConfig({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgres://localhost/pulseops_test',
    JWT_SECRET: randomUUID() + randomUUID(),
    TRUST_PROXY_HOPS: '1',
  })
  const app = createApp({ config })
  const client = request.agent(app)
  const { body } = await client.get('/api/v1/auth/csrf').set('X-Forwarded-For', '198.51.100.10').expect(200)
  const login = (forwardedFor) => client.post('/api/v1/auth/login')
    .set('X-Forwarded-For', forwardedFor)
    .set('X-CSRF-Token', body.data.token)
    .send({})

  for (let attempt = 0; attempt < 20; attempt++) await login('198.51.100.10').expect(422)
  const rejected = await login('203.0.113.20, 198.51.100.10').expect(429)
  expect(rejected.body.error.code).toBe('RATE_LIMITED')
  await login('198.51.100.11').expect(422)
})
