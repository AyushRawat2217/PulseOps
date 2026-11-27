import { describe, expect, it } from 'vitest'
import { jobId } from '../../src/queues/jobs.js'
import { percentages } from '../../src/services/analytics.js'
import { isStale, nextHealth } from '../../src/services/monitorHealth.js'
import { overallStatus } from '../../src/services/statusPages.js'

const monitor = {
  status: 'UP', consecutive_successes: 0, consecutive_failures: 0, first_failure_at: null,
  failure_threshold: 2, recovery_threshold: 2, is_active: true, archived_at: null, interval_seconds: 60,
  configuration_version: 3, last_applied_scheduled_at: null,
}
const completedAt = new Date('2026-06-01T00:00:00Z')

describe('monitor state and analytics', () => {
  it('uses failure and recovery thresholds and preserves a streak across infrastructure errors', () => {
    const failure = { outcome: 'UNEXPECTED_STATUS', completedAt }
    expect(nextHealth(monitor, failure, false)).toMatchObject({ status: 'UP', failures: 1, firstFailureAt: completedAt })
    const failing = { ...monitor, consecutive_failures: 1, first_failure_at: completedAt }
    expect(nextHealth(failing, { outcome: 'BLOCKED_TARGET' }, false)).toMatchObject({ failures: 1, status: 'UP' })
    expect(nextHealth(failing, failure, false)).toMatchObject({ status: 'DOWN', transition: 'OPENED' })
    const down = { ...monitor, status: 'DOWN' }
    expect(nextHealth(down, { outcome: 'UP' }, true)).toMatchObject({ status: 'DOWN', successes: 1, transition: null })
    expect(nextHealth({ ...down, consecutive_successes: 1 }, { outcome: 'DEGRADED' }, true)).toMatchObject({ status: 'DEGRADED', transition: 'RECOVERED' })
  })

  it('rejects paused, expired, outdated and out-of-order checks', () => {
    const check = { configuration_version: 3, scheduled_at: completedAt }
    const timestamp = completedAt.getTime()
    expect(isStale(check, monitor, timestamp)).toBe(false)
    expect(isStale(check, { ...monitor, is_active: false }, timestamp)).toBe(true)
    expect(isStale(check, { ...monitor, configuration_version: 4 }, timestamp)).toBe(true)
    expect(isStale(check, { ...monitor, last_applied_scheduled_at: completedAt }, timestamp)).toBe(true)
    expect(isStale(check, monitor, timestamp + 121_000)).toBe(true)
  })

  it('calculates observed uptime and coverage with an empty-data result', () => {
    expect(percentages(3, 1, 3, 5)).toEqual({ uptime: 75, coverage: 60 })
    expect(percentages(0, 0, 0, 0)).toEqual({ uptime: null, coverage: null })
  })

  it('generates a deterministic queue-safe identifier', () => {
    expect(jobId('MONITOR_CHECK', 'f642393c-16ba-4775-9438-b5f062da534a')).toBe('monitor_check-f642393c-16ba-4775-9438-b5f062da534a')
  })

  it('prioritizes disruptions and handles paused or missing services', () => {
    expect(overallStatus([])).toBe('Status Unknown')
    expect(overallStatus([{ status: 'PAUSED' }])).toBe('Monitoring Paused')
    expect(overallStatus([{ status: 'UP' }, { status: 'DOWN' }])).toBe('Service Disruption')
  })
})
