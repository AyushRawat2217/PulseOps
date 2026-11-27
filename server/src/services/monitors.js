import { transaction } from '../config/db.js'
import { activeIncident, resolveIncident } from '../repositories/incidents.js'
import * as monitors from '../repositories/monitors.js'
import { ApiError } from '../utils/http.js'
import { validatePublicUrl } from './target.js'

const defaults = {
  description: '', method: 'GET', intervalSeconds: 60, timeoutMs: 10000,
  expectedStatusMin: 200, expectedStatusMax: 299, latencyThresholdMs: null, failureThreshold: 2, recoveryThreshold: 2,
}

const checkSettings = ['url', 'method', 'intervalSeconds', 'timeoutMs', 'expectedStatusMin', 'expectedStatusMax', 'latencyThresholdMs', 'failureThreshold', 'recoveryThreshold']
const missingMonitor = () => new ApiError(404, 'MONITOR_NOT_FOUND', 'Monitor not found.')

function normalized(input, allowedOrigins) {
  if (input.expectedStatusMin > input.expectedStatusMax) {
    throw new ApiError(422, 'INVALID_STATUS_RANGE', 'Maximum HTTP status must be at least the minimum status.')
  }
  if (input.latencyThresholdMs !== null && input.latencyThresholdMs > input.timeoutMs) {
    throw new ApiError(422, 'INVALID_LATENCY_THRESHOLD', 'Latency threshold cannot exceed the request timeout.')
  }
  const url = validatePublicUrl(input.url)
  if (allowedOrigins && !allowedOrigins.has(url.origin)) {
    throw new ApiError(422, 'TARGET_NOT_ALLOWED', 'This deployment only monitors approved public destinations.')
  }
  return { ...input, url: url.href }
}

export function monitorService(db, config) {
  return {
    list: (userId, filters) => monitors.listMonitors(db, userId, filters),
    async get(userId, id) {
      const monitor = await monitors.findMonitor(db, userId, id)
      if (!monitor) throw missingMonitor()
      return monitor
    },
    create(userId, input) {
      const fields = normalized({ ...defaults, ...input }, config.allowedOrigins)
      return transaction(db, async (client) => {
        if (await monitors.countMonitors(client, userId) >= config.maxMonitors) {
          throw new ApiError(409, 'MONITOR_LIMIT_REACHED', `This account supports up to ${config.maxMonitors} monitors.`)
        }
        return monitors.insertMonitor(client, userId, fields)
      })
    },
    edit(userId, id, input) {
      if (!Object.keys(input).length) throw new ApiError(422, 'EMPTY_UPDATE', 'Provide monitor fields to update.')
      return transaction(db, async (client) => {
        const existing = await monitors.findMonitor(client, userId, id, true)
        if (!existing) throw missingMonitor()
        const fields = normalized({ ...existing, ...input }, config.allowedOrigins)
        const reset = checkSettings.some((key) => existing[key] !== fields[key])
        return monitors.editMonitor(client, userId, id, fields, reset)
      })
    },
    setActive(userId, id, active) {
      return transaction(db, async (client) => {
        const existing = await monitors.findMonitor(client, userId, id, true)
        if (!existing) throw missingMonitor()
        if (existing.active === active) return existing
        return monitors.setMonitorActive(client, userId, id, active)
      })
    },
    archive(userId, id) {
      return transaction(db, async (client) => {
        if (!await monitors.archiveMonitor(client, userId, id)) throw missingMonitor()
        const incident = await activeIncident(client, id)
        if (incident) await resolveIncident(client, incident.id, 'MONITOR_ARCHIVED')
      })
    },
    counts: (userId) => monitors.monitorCounts(db, userId),
  }
}
