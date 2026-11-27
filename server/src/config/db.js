import pg from 'pg'
import { log } from '../utils/log.js'

export function createPool(connectionString) {
  const pool = new pg.Pool({ connectionString, connectionTimeoutMillis: 3000, statement_timeout: 10000 })
  pool.on('error', (error) => log('error', 'database.connection', { code: error.code }))
  return pool
}

export async function transaction(pool, work) {
  const client = await pool.connect()
  let brokenConnection
  try {
    await client.query('BEGIN')
    const result = await work(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    try {
      await client.query('ROLLBACK')
    } catch (rollbackError) {
      brokenConnection = rollbackError
    }
    throw error
  } finally {
    client.release(brokenConnection)
  }
}
