export async function recordJob(db, type, id) {
  await db.query(
    `INSERT INTO job_outbox(event_type, entity_id, payload)
     VALUES ($1, $2, jsonb_build_object('id', $2::uuid)) ON CONFLICT (event_type, entity_id) DO NOTHING`,
    [type, id],
  )
}

export async function claimDueChecks(db, playgroundEnabled, limit = 50) {
  const { rows } = await db.query(
    `WITH due AS (
       SELECT id, configuration_version,
         next_check_at + floor(extract(epoch FROM now() - next_check_at) / interval_seconds) *
           interval_seconds * interval '1 second' AS scheduled_at
       FROM monitors WHERE is_active AND archived_at IS NULL AND next_check_at <= now() AND (NOT is_synthetic OR $2)
       ORDER BY next_check_at LIMIT $1 FOR UPDATE SKIP LOCKED
     ), advanced AS (
       UPDATE monitors m SET next_check_at = due.scheduled_at + m.interval_seconds * interval '1 second'
       FROM due WHERE m.id = due.id RETURNING m.id
     )
     INSERT INTO scheduled_checks(monitor_id, scheduled_at, configuration_version, trigger)
     SELECT due.id, due.scheduled_at, due.configuration_version, 'SCHEDULED'
     FROM due JOIN advanced USING(id)
     ON CONFLICT (monitor_id, scheduled_at) DO NOTHING RETURNING id`,
    [limit, playgroundEnabled],
  )
  return rows
}

export async function createManualCheck(db, userId, monitorId, synthetic) {
  // A locked owner row also serializes manual-check limits across this account's monitors.
  await db.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId])
  const { rows: [monitor] } = await db.query(
    'SELECT id, is_active, configuration_version FROM monitors WHERE id = $1 AND user_id = $2 AND archived_at IS NULL AND is_synthetic = $3 FOR UPDATE',
    [monitorId, userId, synthetic],
  )
  if (!monitor) return { error: 'NOT_FOUND' }
  if (!monitor.is_active) return { error: 'PAUSED' }
  const { rows: [limits] } = await db.query(
    `SELECT count(*) FILTER (WHERE s.monitor_id = $2 AND s.created_at > now() - interval '30 seconds')::int AS recent,
       count(*)::int AS total FROM scheduled_checks s JOIN monitors m ON m.id = s.monitor_id
     WHERE m.user_id = $1 AND s.trigger = 'MANUAL' AND s.created_at > now() - interval '1 minute'`,
    [userId, monitorId],
  )
  if (limits.recent || limits.total >= 5) return { error: 'RATE_LIMITED' }
  const { rows: [check] } = await db.query(
    `INSERT INTO scheduled_checks(monitor_id, scheduled_at, configuration_version, trigger)
     VALUES ($1, clock_timestamp(), $2, 'MANUAL') RETURNING id, scheduled_at AS "scheduledAt"`,
    [monitorId, monitor.configuration_version],
  )
  await recordJob(db, 'MONITOR_CHECK', check.id)
  return check
}

export async function lockNextOutboxRecord(db) {
  const { rows } = await db.query(
    `SELECT id, event_type, entity_id, payload FROM job_outbox WHERE dispatch_status = 'PENDING'
     ORDER BY created_at, id LIMIT 1 FOR UPDATE SKIP LOCKED`,
  )
  return rows[0]
}

export async function markDispatched(db, record) {
  await db.query("UPDATE job_outbox SET dispatch_status = 'DISPATCHED', dispatched_at = now() WHERE id = $1", [record.id])
  if (record.event_type === 'MONITOR_CHECK') {
    await db.query("UPDATE scheduled_checks SET dispatch_status = 'DISPATCHED' WHERE id = $1", [record.entity_id])
  }
}


export async function expireQueuedChecks(db) {
  await db.query(
    `WITH expired AS (
       UPDATE scheduled_checks SET processing_status = 'SKIPPED', completed_at = now()
       WHERE id IN (
         SELECT s.id FROM scheduled_checks s JOIN monitors m ON m.id = s.monitor_id
         WHERE s.processing_status = 'PENDING'
           AND s.scheduled_at < now() - (greatest(120, m.interval_seconds * 2) + 60) * interval '1 second'
         ORDER BY s.scheduled_at LIMIT 100 FOR UPDATE OF s SKIP LOCKED
       )
       RETURNING id
     ) SELECT count(*) FROM expired`,
  )
  await db.query(
    `DELETE FROM job_outbox WHERE id IN (
       SELECT o.id FROM job_outbox o JOIN scheduled_checks s ON o.entity_id = s.id
       WHERE o.event_type = 'MONITOR_CHECK' AND o.dispatch_status = 'PENDING' AND s.processing_status = 'SKIPPED'
       ORDER BY o.created_at LIMIT 100 FOR UPDATE OF o SKIP LOCKED
     )`,
  )
}
