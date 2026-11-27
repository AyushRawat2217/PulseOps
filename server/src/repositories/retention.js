export async function cleanExpiredRecords(db, days) {
  await db.query(
    `DELETE FROM auth_sessions WHERE id IN (
       SELECT id FROM auth_sessions WHERE expires_at < now() ORDER BY expires_at LIMIT 500
     )`,
  )
  await db.query(
    `DELETE FROM scheduled_checks WHERE id IN (
       SELECT id FROM scheduled_checks WHERE scheduled_at < now() - $1 * interval '1 day' ORDER BY scheduled_at LIMIT 1000
     )`,
    [days],
  )
  await db.query(
    `DELETE FROM monitor_schedule_windows WHERE id IN (
       SELECT id FROM monitor_schedule_windows WHERE ended_at < now() - $1 * interval '1 day' ORDER BY ended_at LIMIT 500
     )`,
    [days],
  )
  await db.query(
    `DELETE FROM job_outbox WHERE id IN (
       SELECT id FROM job_outbox WHERE dispatched_at < now() - interval '7 days' ORDER BY dispatched_at LIMIT 1000
     )`,
  )
}
