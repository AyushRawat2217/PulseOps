import { transaction } from '../config/db.js'
import { applyObservation, finishCheck, getCheckMonitor, getScheduledCheck, saveResult } from '../repositories/checks.js'
import { activeIncident, openIncident, recordIncidentFailure, resolveIncident } from '../repositories/incidents.js'
import { enqueueNotification } from '../repositories/notifications.js'
import { log } from '../utils/log.js'
import { checkHttp } from './checkHttp.js'
import { endpointFailures, isStale, nextHealth } from './monitorHealth.js'

export async function processScheduledCheck(db, id, { runCheck = checkHttp, publish = async () => {}, infrastructureFailure = false } = {}) {
  const update = await transaction(db, async (client) => {
    const check = await getScheduledCheck(client, id)
    if (!check || check.processing_status !== 'PENDING') return

    const { rows: [lock] } = await client.query(
      'SELECT pg_try_advisory_xact_lock(17001, hashtext($1)) AS acquired',
      [check.monitor_id],
    )
    if (!lock.acquired) throw new Error('Monitor currently has a running check.')

    const currentCheck = await getScheduledCheck(client, id)
    if (currentCheck.processing_status !== 'PENDING') return
    const initial = await getCheckMonitor(client, check.monitor_id)
    if (isStale(check, initial)) {
      await finishCheck(client, id, 'SKIPPED')
      return
    }

    // Hold the overlap lock for the request. Acquire row locks only when recording the observation.
    const failureAt = new Date()
    const observation = infrastructureFailure
      ? { outcome: 'INTERNAL_ERROR', failureReason: 'The worker exhausted its retries.', completedAt: failureAt, startedAt: failureAt }
      : await runCheck(initial)

    const monitor = await getCheckMonitor(client, check.monitor_id, true)
    if (isStale(check, monitor, observation.startedAt.getTime())) {
      await finishCheck(client, id, 'SKIPPED')
      return
    }

    const incident = await activeIncident(client, monitor.id)
    const health = nextHealth(monitor, observation, Boolean(incident))
    await saveResult(client, check, observation)
    await applyObservation(client, check, observation, health)
    await finishCheck(client, id, infrastructureFailure ? 'FAILED' : 'COMPLETE')

    let incidentUpdate
    if (health.transition === 'OPENED') {
      const opened = await openIncident(client, monitor, observation, health.firstFailureAt)
      await enqueueNotification(client, monitor.user_id, opened.id, 'OUTAGE')
      incidentUpdate = { id: opened.id, name: 'incident:created' }
    } else if (health.transition === 'RECOVERED') {
      await resolveIncident(client, incident.id, 'RECOVERED', observation.completedAt)
      await enqueueNotification(client, monitor.user_id, incident.id, 'RECOVERY')
      incidentUpdate = { id: incident.id, name: 'incident:resolved' }
    } else if (incident && endpointFailures.includes(observation.outcome)) {
      await recordIncidentFailure(client, incident.id, observation.failureReason)
    }

    return { monitor, health, observation, incidentUpdate }
  })

  if (!update) return
  const { monitor, health, observation, incidentUpdate } = update
  log('info', 'monitor.checked', { monitorId: monitor.id, scheduledCheckId: id, outcome: observation.outcome })
  await publish(monitor.user_id, 'monitor:checked', { monitorId: monitor.id })
  if (health.status !== monitor.status) await publish(monitor.user_id, 'monitor:status-changed', { monitorId: monitor.id, status: health.status })
  if (incidentUpdate) {
    log('info', incidentUpdate.name, { monitorId: monitor.id, incidentId: incidentUpdate.id })
    await publish(monitor.user_id, incidentUpdate.name, { incidentId: incidentUpdate.id })
  }
}
