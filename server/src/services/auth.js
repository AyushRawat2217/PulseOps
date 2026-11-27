import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { transaction } from '../config/db.js'
import * as users from '../repositories/users.js'
import { ApiError } from '../utils/http.js'

const SESSION_SECONDS = 30 * 60
const BCRYPT_COST = 12
const dummyHash = bcrypt.hash('unused timing placeholder', BCRYPT_COST)
const issuer = 'pulseops'
const audience = 'pulseops-web'

const invalidCredentials = () => new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.')
const emailInUse = () => new ApiError(409, 'EMAIL_IN_USE', 'An account already uses this email.')

export function createAuthService(db, config) {
  async function startSession(client, user, passwordHash) {
    const session = await users.createSession(client, user.id, passwordHash, new Date(Date.now() + SESSION_SECONDS * 1000))
    if (!session) throw invalidCredentials()
    const token = jwt.sign({}, config.jwtSecret, {
      algorithm: 'HS256', issuer, audience, subject: user.id, jwtid: session.id, expiresIn: SESSION_SECONDS,
    })
    return { user, token }
  }

  return {
    sessionSeconds: SESSION_SECONDS,
    async register(input) {
      const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST)
      return transaction(db, async (client) => {
        const user = await users.insertUser(client, { ...input, passwordHash })
        if (!user) throw emailInUse()
        return startSession(client, user, passwordHash)
      })
    },
    async login({ email, password }) {
      const record = await users.findCredentials(db, email)
      const valid = await bcrypt.compare(password, record?.passwordHash || await dummyHash)
      if (!record || !valid) throw invalidCredentials()
      const { passwordHash, ...user } = record
      return startSession(db, user, passwordHash)
    },
    async verify(token) {
      let claims
      try {
        claims = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'], issuer, audience })
      } catch {
        throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to access your workspace.')
      }
      const user = await users.findSessionUser(db, claims.sub, claims.jti)
      if (!user) throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to access your workspace.')
      return { user, sessionId: claims.jti, expiresAt: claims.exp * 1000 }
    },
    logout(userId, sessionId) {
      return users.removeSession(db, userId, sessionId)
    },
    async updateProfile(userId, input) {
      try {
        return await users.updateProfile(db, userId, input)
      } catch (error) {
        if (error.code === '23505') throw emailInUse()
        throw error
      }
    },
    async changePassword(user, { currentPassword, password }) {
      const record = await users.findCredentials(db, user.email)
      if (!record || record.id !== user.id || !await bcrypt.compare(currentPassword, record.passwordHash)) {
        throw new ApiError(422, 'INVALID_PASSWORD', 'Current password is incorrect.')
      }
      const passwordHash = await bcrypt.hash(password, BCRYPT_COST)
      return transaction(db, async (client) => {
        if (!await users.replacePassword(client, user.id, record.passwordHash, passwordHash)) {
          throw new ApiError(409, 'PASSWORD_CHANGED', 'The password changed. Sign in again.')
        }
        return startSession(client, user, passwordHash)
      })
    },
  }
}
