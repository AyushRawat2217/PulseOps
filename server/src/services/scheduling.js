import { transaction } from '../config/db.js'
import { jobId } from '../queues/jobs.js'
import { claimDueChecks, createManualCheck, lockNextOutboxRecord, markDispatched, recordJob } from '../repositories/jobs.js'
import { ApiError } from '../utils/http.js'

export function scheduleDue(db, playgroundEnabled = false) {
  return transaction(db, async (client) => {
    const checks = await claimDueChecks(client, playgroundEnabled)
    for (const { id } of checks) await recordJob(client, 'MONITOR_CHECK', id)
    return checks.length
  })
}

export function dispatchNext(db, queues) {
  return transaction(db, async (client) => {
    const record = await lockNextOutboxRecord(client)
    if (!record) return false
    await queues[record.event_type].add(record.event_type, record.payload, { jobId: jobId(record.event_type, record.entity_id) })
    await markDispatched(client, record)
    return true
  })
}

export async function requestManualCheck(db, userId, monitorId, synthetic = false) {
  const check = await transaction(db, (client) => createManualCheck(client, userId, monitorId, synthetic))
  if (check.error === 'NOT_FOUND') throw new ApiError(404, 'MONITOR_NOT_FOUND', 'Monitor not found.')
  if (check.error === 'PAUSED') throw new ApiError(409, 'MONITOR_PAUSED', 'Resume this monitor before requesting a check.')
  if (check.error === 'RATE_LIMITED') throw new ApiError(429, 'CHECK_RATE_LIMITED', 'Please wait before requesting another check.')
  return { scheduledCheckId: check.id, scheduledAt: check.scheduledAt }
}
