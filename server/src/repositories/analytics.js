import { endpointFailures, successfulOutcomes } from '../services/monitorHealth.js'

const scope = `WITH selected AS (
  SELECT id FROM monitors WHERE user_id = $1 AND ($2::uuid IS NULL OR id = $2) AND is_synthetic = $3
)`

export async function checkAnalytics(db, { userId, monitorId, synthetic = false, start, end, bucket }) {
  const parameters = [userId, monitorId, synthetic, start, end]
  const outcomeParameters = [...parameters, successfulOutcomes, endpointFailures]
  const [metrics, series, coverage, incidents] = await Promise.all([
    db.query(`${scope}
      SELECT count(*)::int AS "totalChecks", count(*) FILTER (WHERE outcome = ANY($6))::int AS successful,
        count(*) FILTER (WHERE outcome = ANY($7))::int AS failed,
        avg(response_time_ms) FILTER (WHERE outcome = ANY($6))::float AS "averageMs",
        min(response_time_ms) FILTER (WHERE outcome = ANY($6)) AS "minimumMs",
        max(response_time_ms) FILTER (WHERE outcome = ANY($6)) AS "maximumMs",
        percentile_cont(0.95) WITHIN GROUP (ORDER BY response_time_ms)
          FILTER (WHERE outcome = ANY($6)) AS "p95Ms"
      FROM check_results r JOIN selected ON selected.id = r.monitor_id
      WHERE r.scheduled_at >= $4 AND r.scheduled_at <= $5`, outcomeParameters),
    db.query(`${scope}, observations AS (
        SELECT date_bin($8, r.scheduled_at, timestamptz '2000-01-01') AS bucket,
          count(*) FILTER (WHERE outcome = ANY($6))::int AS successful,
          count(*) FILTER (WHERE outcome = ANY($7))::int AS failed,
          avg(response_time_ms) FILTER (WHERE outcome = ANY($6))::float AS latency
        FROM check_results r JOIN selected ON selected.id = r.monitor_id
        WHERE r.scheduled_at >= $4 AND r.scheduled_at <= $5 GROUP BY bucket
      ), outages AS (
        SELECT date_bin($8, i.detected_at, timestamptz '2000-01-01') AS bucket, count(*)::int AS incidents
        FROM incidents i JOIN selected ON selected.id = i.monitor_id
        WHERE i.detected_at >= $4 AND i.detected_at <= $5 GROUP BY bucket
      )
      SELECT time, coalesce(successful, 0) AS successful, coalesce(failed, 0) AS failed, latency,
        coalesce(incidents, 0) AS incidents, round(100.0 * successful / nullif(successful + failed, 0), 2)::float AS uptime
      FROM generate_series(date_bin($8, $4::timestamptz, timestamptz '2000-01-01'),
        date_bin($8, $5::timestamptz, timestamptz '2000-01-01'), $8::interval) AS buckets(time)
      LEFT JOIN observations ON observations.bucket = time LEFT JOIN outages ON outages.bucket = time ORDER BY time`,
    [...outcomeParameters, bucket]),
    db.query(`${scope}, expected AS (
        SELECT coalesce(sum(
          ceil(extract(epoch FROM least(coalesce(ended_at, $5), $5) - started_at) / interval_seconds) -
          ceil(extract(epoch FROM greatest(started_at, $4) - started_at) / interval_seconds)
        ), 0)::int AS count
        FROM monitor_schedule_windows w JOIN selected ON selected.id = w.monitor_id
        WHERE started_at < $5 AND (ended_at IS NULL OR ended_at > $4)
      ), observed AS (
        SELECT count(*)::int AS count FROM check_results r
        JOIN selected ON selected.id = r.monitor_id JOIN scheduled_checks s ON s.id = r.scheduled_check_id
        WHERE r.scheduled_at >= $4 AND r.scheduled_at <= $5 AND s.trigger = 'SCHEDULED'
          AND (outcome = ANY($6) OR outcome = ANY($7))
      )
      SELECT expected.count AS expected, observed.count AS observed FROM expected CROSS JOIN observed`, outcomeParameters),
    db.query(`${scope}
      SELECT count(*) FILTER (WHERE detected_at >= $4 AND detected_at <= $5)::int AS total,
        count(*) FILTER (WHERE status IN ('OPEN', 'ACKNOWLEDGED'))::int AS open,
        avg(extract(epoch FROM detected_at - first_failure_at))
          FILTER (WHERE detected_at >= $4 AND detected_at <= $5)::float AS "meanDetectSeconds",
        avg(extract(epoch FROM resolved_at - detected_at))
          FILTER (WHERE resolution_reason = 'RECOVERED' AND resolved_at >= $4 AND resolved_at <= $5)::float AS "meanResolveSeconds"
      FROM incidents i JOIN selected ON selected.id = i.monitor_id`, parameters),
  ])

  return { metrics: metrics.rows[0], series: series.rows, coverage: coverage.rows[0], incidents: incidents.rows[0] }
}

export async function listCheckResults(db, id, start, { page = 1, limit = 20 } = {}) {
  const [records, count] = await Promise.all([
    db.query(`SELECT id, scheduled_check_id AS "scheduledCheckId", scheduled_at AS "scheduledAt", started_at AS "startedAt",
        completed_at AS "completedAt", response_time_ms AS "responseTimeMs", http_status AS "httpStatus", outcome, failure_reason AS "failureReason"
      FROM check_results WHERE monitor_id = $1 AND scheduled_at >= $2 ORDER BY scheduled_at DESC, id LIMIT $3 OFFSET $4`,
    [id, start, limit, (page - 1) * limit]),
    db.query('SELECT count(*)::int AS total FROM check_results WHERE monitor_id = $1 AND scheduled_at >= $2', [id, start]),
  ])
  return { checks: records.rows, pagination: { page, limit, total: count.rows[0].total } }
}

export async function activity(db, userId) {
  const { rows } = await db.query(
    `SELECT m.id AS "monitorId", NULL::uuid AS "incidentId", m.name AS "monitorName", 'MONITOR_CREATED' AS type, m.created_at AS "occurredAt"
       FROM monitors m WHERE m.user_id = $1 AND NOT m.is_synthetic
     UNION ALL
     SELECT m.id, i.id, m.name, 'OUTAGE', i.detected_at FROM incidents i JOIN monitors m ON m.id = i.monitor_id
       WHERE m.user_id = $1 AND NOT m.is_synthetic
     UNION ALL
     SELECT m.id, i.id, m.name,
       CASE WHEN i.resolution_reason = 'RECOVERED' THEN 'RECOVERY' ELSE 'INCIDENT_CLOSED' END, i.resolved_at
       FROM incidents i JOIN monitors m ON m.id = i.monitor_id
       WHERE m.user_id = $1 AND NOT m.is_synthetic AND i.resolved_at IS NOT NULL
     ORDER BY "occurredAt" DESC LIMIT 15`,
    [userId],
  )
  return rows
}
