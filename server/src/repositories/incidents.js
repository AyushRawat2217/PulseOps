const fields = `
  i.id, i.monitor_id AS "monitorId", m.name AS "monitorName", i.title, i.status, i.failure_reason AS "failureReason",
  i.first_failure_at AS "firstFailureAt", i.detected_at AS "detectedAt", i.acknowledged_at AS "acknowledgedAt",
  i.resolved_at AS "resolvedAt", i.resolution_reason AS "resolutionReason",
  floor(extract(epoch FROM i.resolved_at - i.detected_at))::int AS "durationSeconds"
`

export async function activeIncident(db, monitorId) {
  const { rows } = await db.query("SELECT id FROM incidents WHERE monitor_id = $1 AND status IN ('OPEN', 'ACKNOWLEDGED')", [monitorId])
  return rows[0]
}

export async function addIncidentEvent(db, incidentId, type, message, userId = null, at = new Date()) {
  await db.query(
    'INSERT INTO incident_events(incident_id, event_type, message, created_by, created_at) VALUES ($1, $2, $3, $4, $5)',
    [incidentId, type, message, userId, at],
  )
}

export async function openIncident(db, monitor, result, firstFailureAt) {
  const { rows: [incident] } = await db.query(
    `INSERT INTO incidents(monitor_id, title, status, failure_reason, first_failure_at, detected_at)
     VALUES ($1, $2, 'OPEN', $3, $4, $5) RETURNING id`,
    [monitor.id, `${monitor.name} is unavailable`, result.failureReason || 'The check failed.', firstFailureAt, result.completedAt],
  )
  await addIncidentEvent(db, incident.id, 'OPENED', 'Consecutive failed checks confirmed the outage.', null, result.completedAt)
  return incident
}

export async function recordIncidentFailure(db, id, reason) {
  await db.query('UPDATE incidents SET failure_reason = $2, updated_at = now() WHERE id = $1', [id, reason || 'The check failed.'])
}

export async function resolveIncident(db, id, reason, time = new Date()) {
  await db.query("UPDATE incidents SET status = 'RESOLVED', resolved_at = greatest($2, detected_at), resolution_reason = $3, updated_at = now() WHERE id = $1", [id, time, reason])
  await addIncidentEvent(db, id, reason, reason === 'RECOVERED' ? 'Consecutive successful checks confirmed recovery.' : 'The monitor was archived.', null, time)
}

export async function listIncidents(db, userId, { monitorId, status, synthetic = false, page = 1, limit = 20 } = {}) {
  const where = 'WHERE m.user_id = $1 AND ($2::uuid IS NULL OR m.id = $2) AND ($3::text IS NULL OR i.status = $3) AND m.is_synthetic = $4'
  const params = [userId, monitorId, status, synthetic]
  const [records, count] = await Promise.all([
    db.query(`SELECT ${fields} FROM incidents i JOIN monitors m ON m.id = i.monitor_id ${where}
      ORDER BY i.detected_at DESC, i.id LIMIT $5 OFFSET $6`, [...params, limit, (page - 1) * limit]),
    db.query(`SELECT count(*)::int AS total FROM incidents i JOIN monitors m ON m.id = i.monitor_id ${where}`, params),
  ])
  return { incidents: records.rows, pagination: { page, limit, total: count.rows[0].total } }
}

export async function findIncident(db, userId, id, lock = false) {
  const { rows } = await db.query(
    `SELECT ${fields} FROM incidents i JOIN monitors m ON m.id = i.monitor_id
     WHERE m.user_id = $1 AND i.id = $2 AND NOT m.is_synthetic ${lock ? 'FOR UPDATE OF i' : ''}`,
    [userId, id],
  )
  return rows[0]
}

export async function incidentTimeline(db, id) {
  const { rows } = await db.query(
    `SELECT id, event_type AS type, message, created_at AS "createdAt"
     FROM incident_events WHERE incident_id = $1 ORDER BY created_at DESC, id DESC LIMIT 100`,
    [id],
  )
  return rows
}

export async function acknowledgeIncident(db, incidentId, userId) {
  await db.query("UPDATE incidents SET status = 'ACKNOWLEDGED', acknowledged_at = now(), updated_at = now() WHERE id = $1", [incidentId])
  await addIncidentEvent(db, incidentId, 'ACKNOWLEDGED', 'The outage was acknowledged.', userId)
}
