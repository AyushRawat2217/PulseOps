export async function getScheduledCheck(db, id) {
  const { rows } = await db.query('SELECT * FROM scheduled_checks WHERE id = $1', [id])
  return rows[0]
}

export async function getCheckMonitor(db, id, lock = false) {
  const { rows } = await db.query(`SELECT * FROM monitors WHERE id = $1 ${lock ? 'FOR UPDATE' : ''}`, [id])
  return rows[0]
}

export async function finishCheck(db, id, state) {
  await db.query(
    'UPDATE scheduled_checks SET processing_status = $2, completed_at = now() WHERE id = $1 AND processing_status = $3',
    [id, state, 'PENDING'],
  )
}

export async function saveResult(db, check, result) {
  await db.query(
    `INSERT INTO check_results(scheduled_check_id, monitor_id, scheduled_at, started_at, completed_at,
       response_time_ms, http_status, outcome, failure_reason)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [check.id, check.monitor_id, check.scheduled_at, result.startedAt, result.completedAt,
      result.responseTimeMs, result.httpStatus, result.outcome, result.failureReason],
  )
}

export async function applyObservation(db, check, result, health) {
  await db.query(
    `UPDATE monitors SET status = $2, consecutive_failures = $3, consecutive_successes = $4, first_failure_at = $5,
       last_checked_at = $6, last_applied_scheduled_at = $7, updated_at = now() WHERE id = $1`,
    [check.monitor_id, health.status, health.failures, health.successes, health.firstFailureAt, result.completedAt, check.scheduled_at],
  )
}
