const publicFields = 'id, name, email, created_at AS "createdAt", updated_at AS "updatedAt"'

export async function insertUser(db, { name, email, passwordHash }) {
  const { rows } = await db.query(
    `INSERT INTO users(name, email, password_hash) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO NOTHING RETURNING ${publicFields}`,
    [name, email, passwordHash],
  )
  return rows[0]
}

export async function findCredentials(db, email) {
  const { rows } = await db.query(
    `SELECT ${publicFields}, password_hash AS "passwordHash" FROM users WHERE email = $1`,
    [email],
  )
  return rows[0]
}

export async function createSession(db, userId, passwordHash, expiresAt) {
  const { rows } = await db.query(
    `INSERT INTO auth_sessions(user_id, expires_at)
     SELECT id, $3 FROM users WHERE id = $1 AND password_hash = $2 FOR SHARE
     RETURNING id`,
    [userId, passwordHash, expiresAt],
  )
  return rows[0]
}

export async function findSessionUser(db, userId, sessionId) {
  const { rows } = await db.query(
    `SELECT u.id, u.name, u.email, u.created_at AS "createdAt", u.updated_at AS "updatedAt"
     FROM auth_sessions s JOIN users u ON u.id = s.user_id
     WHERE s.id = $1 AND u.id = $2 AND s.expires_at > now()`,
    [sessionId, userId],
  )
  return rows[0]
}

export async function removeSession(db, userId, sessionId) {
  await db.query('DELETE FROM auth_sessions WHERE user_id = $1 AND id = $2', [userId, sessionId])
}

export async function updateProfile(db, userId, { name, email }) {
  const { rows } = await db.query(
    `UPDATE users SET name = coalesce($2, name), email = coalesce($3, email), updated_at = now()
     WHERE id = $1 RETURNING ${publicFields}`,
    [userId, name, email],
  )
  return rows[0]
}

export async function replacePassword(db, userId, previousHash, newHash) {
  const { rowCount } = await db.query(
    'UPDATE users SET password_hash = $3, updated_at = now() WHERE id = $1 AND password_hash = $2',
    [userId, previousHash, newHash],
  )
  if (rowCount) await db.query('DELETE FROM auth_sessions WHERE user_id = $1', [userId])
  return rowCount > 0
}
