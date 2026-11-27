import { transaction } from '../config/db.js'
import { listIncidents } from '../repositories/incidents.js'
import { requestManualCheck } from './scheduling.js'
import { ApiError } from '../utils/http.js'

export const scenarios = ['HEALTHY', 'SLOW', 'HTTP_500', 'HTTP_503', 'TIMEOUT', 'TEMPORARY_OUTAGE', 'RECOVERED']

const fields = `id, status, fixture_scenario AS scenario, fixture_changed_at AS "scenarioChangedAt",
  last_checked_at AS "lastCheckedAt", next_check_at AS "nextCheckAt"`

async function findFixture(db, userId) {
  const { rows } = await db.query(`SELECT ${fields} FROM monitors WHERE user_id = $1 AND is_synthetic AND archived_at IS NULL`, [userId])
  return rows[0]
}

export function playgroundService(db, analytics) {
  return {
    async get(userId) {
      const monitor = await findFixture(db, userId)
      if (!monitor) return { monitor: null, checks: [], incidents: [] }
      const [observations, history] = await Promise.all([
        analytics.checks(monitor.id, { range: '24h', limit: 10 }),
        listIncidents(db, userId, { monitorId: monitor.id, synthetic: true, limit: 10 }),
      ])
      return { monitor, checks: observations.checks, incidents: history.incidents }
    },
    create(userId) {
      return transaction(db, async (client) => {
        await client.query(
          `INSERT INTO monitors(user_id, name, target_url, interval_seconds, latency_threshold_ms,
             is_synthetic, fixture_scenario, fixture_changed_at)
           VALUES ($1, 'Playground endpoint', 'https://fixture.example.test/', 30, 500, true, 'HEALTHY', now())
           ON CONFLICT (user_id) WHERE is_synthetic AND archived_at IS NULL DO NOTHING`,
          [userId],
        )
        return findFixture(client, userId)
      })
    },
    async setScenario(userId, scenario) {
      const { rows: [monitor] } = await db.query(
        `UPDATE monitors SET fixture_scenario = $2, fixture_changed_at = now(), next_check_at = now(),
           configuration_version = configuration_version + 1, updated_at = now()
         WHERE user_id = $1 AND is_synthetic AND archived_at IS NULL RETURNING ${fields}`,
        [userId, scenario],
      )
      if (!monitor) throw new ApiError(404, 'FIXTURE_NOT_FOUND', 'Start your playground fixture first.')
      return monitor
    },
    async check(userId) {
      const monitor = await findFixture(db, userId)
      if (!monitor) throw new ApiError(404, 'FIXTURE_NOT_FOUND', 'Start your playground fixture first.')
      return requestManualCheck(db, userId, monitor.id, true)
    },
  }
}

export function runFixture(monitor, now = new Date()) {
  const temporaryOutage = monitor.fixture_scenario === 'TEMPORARY_OUTAGE' &&
    now.getTime() - monitor.fixture_changed_at.getTime() < 90_000
  let outcome = 'UP'
  let httpStatus = 200
  let failureReason = null
  let responseTimeMs = 115
  if (monitor.fixture_scenario === 'SLOW') {
    outcome = 'DEGRADED'
    responseTimeMs = 740
    failureReason = 'Simulated latency exceeded the warning threshold.'
  } else if (monitor.fixture_scenario === 'HTTP_500' || monitor.fixture_scenario === 'HTTP_503' || temporaryOutage) {
    outcome = 'UNEXPECTED_STATUS'
    httpStatus = monitor.fixture_scenario === 'HTTP_500' ? 500 : 503
    failureReason = `Simulated HTTP ${httpStatus}.`
  } else if (monitor.fixture_scenario === 'TIMEOUT') {
    outcome = 'TIMEOUT'
    httpStatus = null
    responseTimeMs = null
    failureReason = 'Simulated request timeout.'
  }
  return { outcome, httpStatus, responseTimeMs, failureReason, startedAt: now, completedAt: now }
}
