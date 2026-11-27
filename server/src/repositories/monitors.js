import { endpointFailures, successfulOutcomes } from '../services/monitorHealth.js'

const fields = `
  id, name, description, target_url AS url, http_method AS method, interval_seconds AS "intervalSeconds",
  timeout_ms AS "timeoutMs", expected_status_min AS "expectedStatusMin", expected_status_max AS "expectedStatusMax",
  latency_threshold_ms AS "latencyThresholdMs", failure_threshold AS "failureThreshold", recovery_threshold AS "recoveryThreshold",
  status, is_active AS "active", last_checked_at AS "lastCheckedAt", next_check_at AS "nextCheckAt",
  created_at AS "createdAt", updated_at AS "updatedAt"
`

const sortColumns = { newest: '"createdAt" DESC', name: 'lower(name) ASC', lastChecked: '"lastCheckedAt" DESC NULLS LAST' }

export async function listMonitors(db, userId, { search = '', status, sort = 'newest', page = 1, limit = 20 }) {
  const where = `WHERE user_id = $1 AND archived_at IS NULL AND NOT is_synthetic
    AND ($2::text IS NULL OR status = $2)
    AND strpos(lower(name), lower($3)) > 0`
  const params = [userId, status, search]
  const [records, count] = await Promise.all([
    db.query(`SELECT selected.*, latest.response_time_ms AS "responseTimeMs", latest.history,
                stats.uptime
       FROM (SELECT ${fields} FROM monitors ${where} ORDER BY ${sortColumns[sort]}, id LIMIT $4 OFFSET $5) selected
       LEFT JOIN LATERAL (
         SELECT (array_agg(r.response_time_ms ORDER BY r.scheduled_at DESC))[1] AS response_time_ms,
           array_agg(r.outcome ORDER BY r.scheduled_at) AS history
         FROM (SELECT response_time_ms, outcome, scheduled_at FROM check_results
               WHERE monitor_id = selected.id ORDER BY scheduled_at DESC LIMIT 20) r
       ) latest ON true
       LEFT JOIN LATERAL (
         SELECT (100.0 * count(*) FILTER (WHERE outcome = ANY($6)) /
           nullif(count(*) FILTER (WHERE outcome = ANY($6) OR outcome = ANY($7)), 0))::float AS uptime
         FROM check_results WHERE monitor_id = selected.id AND scheduled_at >= now() - interval '24 hours'
       ) stats ON true ORDER BY ${sortColumns[sort]}, id`,
    [...params, limit, (page - 1) * limit, successfulOutcomes, endpointFailures]),
    db.query(`SELECT count(*)::int AS total FROM monitors ${where}`, params),
  ])
  return { monitors: records.rows, pagination: { page, limit, total: count.rows[0].total } }
}

export async function findMonitor(db, userId, id, lock = false) {
  const { rows } = await db.query(
    `SELECT ${fields}, (
       SELECT json_build_object('outcome', outcome, 'httpStatus', http_status, 'responseTimeMs', response_time_ms, 'failureReason', failure_reason)
       FROM check_results WHERE monitor_id = monitors.id AND completed_at = monitors.last_checked_at
       ORDER BY scheduled_at DESC LIMIT 1
     ) AS "lastResult"
     FROM monitors WHERE id = $1 AND user_id = $2 AND archived_at IS NULL AND NOT is_synthetic ${lock ? 'FOR UPDATE' : ''}`,
    [id, userId],
  )
  return rows[0]
}

export async function countMonitors(db, userId) {
  // Serialize account-level creation so two concurrent requests cannot exceed the limit.
  await db.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId])
  const { rows } = await db.query('SELECT count(*)::int AS count FROM monitors WHERE user_id = $1 AND archived_at IS NULL AND NOT is_synthetic', [userId])
  return rows[0].count
}

function configurationValues(monitor) {
  return [monitor.name, monitor.description, monitor.url, monitor.method, monitor.intervalSeconds, monitor.timeoutMs,
    monitor.expectedStatusMin, monitor.expectedStatusMax, monitor.latencyThresholdMs, monitor.failureThreshold, monitor.recoveryThreshold]
}

export async function insertMonitor(db, userId, input) {
  const { rows } = await db.query(
    `INSERT INTO monitors(user_id, name, description, target_url, http_method, interval_seconds, timeout_ms,
       expected_status_min, expected_status_max, latency_threshold_ms, failure_threshold, recovery_threshold)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING ${fields}`,
    [userId, ...configurationValues(input)],
  )
  return rows[0]
}

export async function editMonitor(db, userId, id, input, reset) {
  const { rows } = await db.query(
    `UPDATE monitors SET name = $3, description = $4, target_url = $5, http_method = $6,
       interval_seconds = $7, timeout_ms = $8, expected_status_min = $9, expected_status_max = $10,
       latency_threshold_ms = $11, failure_threshold = $12, recovery_threshold = $13,
       status = CASE WHEN $14 AND is_active THEN 'PENDING' ELSE status END,
       next_check_at = CASE WHEN $14 AND is_active THEN now() ELSE next_check_at END,
       last_checked_at = CASE WHEN $14 THEN NULL ELSE last_checked_at END,
       first_failure_at = CASE WHEN $14 THEN NULL ELSE first_failure_at END,
       consecutive_failures = CASE WHEN $14 THEN 0 ELSE consecutive_failures END,
       consecutive_successes = CASE WHEN $14 THEN 0 ELSE consecutive_successes END,
       configuration_version = configuration_version + CASE WHEN $14 THEN 1 ELSE 0 END, updated_at = now()
     WHERE id = $1 AND user_id = $2 AND archived_at IS NULL AND NOT is_synthetic RETURNING ${fields}`,
    [id, userId, ...configurationValues(input), reset],
  )
  return rows[0]
}

export async function setMonitorActive(db, userId, id, active) {
  const { rows } = await db.query(
    `UPDATE monitors SET is_active = $3::boolean, status = CASE WHEN $3 THEN 'PENDING' ELSE 'PAUSED' END,
       next_check_at = CASE WHEN $3 THEN now() ELSE NULL END,
       configuration_version = configuration_version + 1, first_failure_at = NULL, consecutive_failures = 0, consecutive_successes = 0, updated_at = now()
     WHERE id = $1 AND user_id = $2 AND archived_at IS NULL AND NOT is_synthetic RETURNING ${fields}`,
    [id, userId, active],
  )
  return rows[0]
}

export async function archiveMonitor(db, userId, id) {
  const { rowCount } = await db.query(
    `UPDATE monitors SET archived_at = now(), updated_at = now(), is_active = false, status = 'PAUSED',
       next_check_at = NULL, configuration_version = configuration_version + 1
     WHERE id = $1 AND user_id = $2 AND archived_at IS NULL AND NOT is_synthetic`,
    [id, userId],
  )
  return rowCount > 0
}

export async function monitorCounts(db, userId) {
  const { rows } = await db.query(
    `SELECT count(*) FILTER (WHERE is_active)::int AS active, count(*) FILTER (WHERE status = 'UP')::int AS operational,
       count(*) FILTER (WHERE status = 'DOWN')::int AS down, count(*) FILTER (WHERE status = 'DEGRADED')::int AS degraded
     FROM monitors WHERE user_id = $1 AND archived_at IS NULL AND NOT is_synthetic`,
    [userId],
  )
  return rows[0]
}
