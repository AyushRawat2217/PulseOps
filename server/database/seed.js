import bcrypt from 'bcrypt'
import { createPool } from '../src/config/db.js'
import { loadConfig } from '../src/config/env.js'
import { insertUser } from '../src/repositories/users.js'

const config = loadConfig()
const email = process.env.SEED_EMAIL?.trim().toLowerCase()
const password = process.env.SEED_PASSWORD
if (config.production) throw new Error('Seed accounts are available in development only.')
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || !password || password.length < 12 || Buffer.byteLength(password) > 72) {
  throw new Error('Set a valid SEED_EMAIL and a SEED_PASSWORD of at least 12 characters and at most 72 bytes.')
}

const db = createPool(config.databaseUrl)
try {
  const passwordHash = await bcrypt.hash(password, 12)
  const user = await insertUser(db, { name: 'Development operator', email, passwordHash })
  console.info(user ? 'Created the development seed account.' : 'The development account already exists.')
} finally {
  await db.end()
}
