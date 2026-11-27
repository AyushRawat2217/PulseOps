import { activity, checkAnalytics, listCheckResults } from '../repositories/analytics.js'
import { ranges } from '../validators/analytics.js'

export function dateRange(range = '24h') {
  const rangeConfig = ranges[range]
  const end = new Date()
  return { start: new Date(end.getTime() - rangeConfig.seconds * 1000), end, bucket: rangeConfig.bucket }
}

export function percentages(successful, failed, observed, expected) {
  const observations = successful + failed
  return {
    uptime: observations ? 100 * successful / observations : null,
    coverage: expected ? Math.min(100, 100 * observed / expected) : null,
  }
}

export function analyticsService(db) {
  return {
    async overview(userId, monitorId, range, synthetic = false) {
      const period = dateRange(range)
      const { metrics, series, coverage, incidents } = await checkAnalytics(db, { userId, monitorId, synthetic, ...period })
      return {
        ...period, ...metrics, ...percentages(metrics.successful, metrics.failed, coverage.observed, coverage.expected),
        expected: coverage.expected, observed: coverage.observed, incidents, series,
      }
    },
    checks: (id, input) => listCheckResults(db, id, dateRange(input.range).start, input),
    activity: (userId) => activity(db, userId),
  }
}
