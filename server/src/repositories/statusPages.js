import { endpointFailures, successfulOutcomes } from '../services/monitorHealth.js'

const fields = 'id, name, description, slug, is_published AS published, created_at AS "createdAt", updated_at AS "updatedAt"'

export async function listStatusPages(db, userId) {
  const { rows } = await db.query(`SELECT ${fields} FROM status_pages WHERE user_id = $1 ORDER BY created_at DESC, id LIMIT 10`, [userId])
  return rows
}

export async function findStatusPage(db, userId, id, lock = false) {
  const { rows } = await db.query(`SELECT ${fields} FROM status_pages WHERE user_id = $1 AND id = $2 ${lock ? 'FOR UPDATE' : ''}`, [userId, id])
  return rows[0]
}

export async function pageComponents(db, id) {
  const { rows } = await db.query(
    `SELECT link.monitor_id AS "monitorId", link.public_name AS "publicName", m.name AS "monitorName", m.status,
        (m.archived_at IS NOT NULL) AS archived
     FROM status_page_monitors link JOIN monitors m ON m.id = link.monitor_id
     WHERE link.status_page_id = $1 ORDER BY link.display_order`,
    [id],
  )
  return rows
}

export async function insertStatusPage(db, userId, page) {
  const { rows } = await db.query(
    `INSERT INTO status_pages(user_id, name, description, slug, is_published)
     VALUES ($1, $2, $3, $4, $5) RETURNING ${fields}`,
    [userId, page.name, page.description, page.slug, page.published],
  )
  return rows[0]
}

export async function updateStatusPage(db, userId, id, page) {
  const { rows } = await db.query(
    `UPDATE status_pages SET name = $3, description = $4, slug = $5, is_published = $6, updated_at = now()
     WHERE user_id = $1 AND id = $2 RETURNING ${fields}`,
    [userId, id, page.name, page.description, page.slug, page.published],
  )
  return rows[0]
}

export async function replaceComponents(db, userId, id, components) {
  await db.query('DELETE FROM status_page_monitors WHERE status_page_id = $1 AND user_id = $2', [id, userId])
  if (!components.length) return true
  const { rowCount } = await db.query(
    `INSERT INTO status_page_monitors(status_page_id, user_id, monitor_id, public_name, display_order)
     SELECT $1, $2, m.id, selection.name, selection.position - 1
     FROM unnest($3::uuid[], $4::text[]) WITH ORDINALITY AS selection(id, name, position)
     JOIN monitors m ON m.id = selection.id AND m.user_id = $2
     WHERE m.archived_at IS NULL AND NOT m.is_synthetic`,
    [id, userId, components.map(({ monitorId }) => monitorId), components.map(({ publicName }) => publicName)],
  )
  return rowCount === components.length
}

export async function deleteStatusPage(db, userId, id) {
  const { rowCount } = await db.query('DELETE FROM status_pages WHERE user_id = $1 AND id = $2', [userId, id])
  return rowCount > 0
}

export async function publicPage(db, slug) {
  const { rows: [page] } = await db.query('SELECT id, name, description, updated_at AS "updatedAt" FROM status_pages WHERE slug = $1 AND is_published FOR SHARE', [slug])
  if (!page) return

  const { rows: components } = await db.query(
    `SELECT link.id, link.public_name AS name, m.status, m.last_checked_at AS "lastCheckedAt",
       coalesce(history.observations, '[]'::json) AS history
     FROM status_page_monitors link JOIN monitors m ON m.id = link.monitor_id
     LEFT JOIN LATERAL (
       SELECT json_agg(summary ORDER BY day) AS observations
       FROM (
         SELECT (scheduled_at AT TIME ZONE 'UTC')::date AS day,
           count(*) FILTER (WHERE outcome = ANY($2))::int AS successful,
           count(*) FILTER (WHERE outcome = ANY($3))::int AS failed
         FROM check_results WHERE monitor_id = m.id AND scheduled_at >= now() - interval '14 days'
           AND (outcome = ANY($2) OR outcome = ANY($3)) GROUP BY day
       ) summary
     ) history ON true
     WHERE link.status_page_id = $1 AND m.archived_at IS NULL AND NOT m.is_synthetic ORDER BY link.display_order`,
    [page.id, successfulOutcomes, endpointFailures],
  )
  const { rows: incidents } = await db.query(
    `SELECT i.id, link.public_name AS component, i.status, i.detected_at AS "detectedAt",
       i.resolved_at AS "resolvedAt", i.resolution_reason AS "resolutionReason"
     FROM incidents i JOIN status_page_monitors link ON i.monitor_id = link.monitor_id
     JOIN monitors m ON m.id = link.monitor_id
     WHERE link.status_page_id = $1 AND m.archived_at IS NULL AND NOT m.is_synthetic
     ORDER BY (i.status <> 'RESOLVED') DESC, i.detected_at DESC LIMIT 20`,
    [page.id],
  )

  return { name: page.name, description: page.description, updatedAt: page.updatedAt, components, incidents }
}
