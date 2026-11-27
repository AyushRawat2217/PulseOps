import { readdir, readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import '../src/config/env.js'
import { createPool } from '../src/config/db.js'

const directory = new URL('./migrations/', import.meta.url)

export async function migrate(pool) {
  const client = await pool.connect()
  try {
    await client.query("SELECT pg_advisory_lock(hashtext('pulseops_migrations'))")
    await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())')
    const { rows } = await client.query('SELECT name FROM schema_migrations')
    const applied = new Set(rows.map(({ name }) => name))
    for (const file of (await readdir(directory)).filter((name) => name.endsWith('.sql')).sort()) {
      if (applied.has(file)) continue
      const sql = await readFile(new URL(file, directory), 'utf8')
      await client.query('BEGIN')
      try {
        await client.query(sql)
        await client.query('INSERT INTO schema_migrations(name) VALUES ($1)', [file])
        await client.query('COMMIT')
      } catch (error) {
        await client.query('ROLLBACK')
        throw error
      }
      console.info(`Applied ${file}`)
    }
  } finally {
    // Closing this dedicated connection always releases the session-level migration lock.
    client.release(true)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const databaseUrl = process.argv.includes('--test') ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL
  if (!databaseUrl) throw new Error('Set the database URL in server/.env.')
  if (process.argv.includes('--test') && databaseUrl === process.env.DATABASE_URL) throw new Error('Use a distinct test database.')
  const pool = createPool(databaseUrl)
  try {
    await migrate(pool)
  } finally {
    await pool.end()
  }
}
