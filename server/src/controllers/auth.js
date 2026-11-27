import { success } from '../utils/http.js'

export function authController(auth, cookies, publish, config) {
  async function authenticate(res, session, status) {
    const { token, user } = await session
    cookies.set(res, token)
    success(res, { user }, status)
  }

  return {
    register: (req, res) => authenticate(res, auth.register(req.input), 201),
    login: (req, res) => authenticate(res, auth.login(req.input)),
    async logout(req, res) {
      await auth.logout(req.user.id, req.sessionId)
      await publish(req.user.id, 'session:revoked', { sessionId: req.sessionId })
      cookies.clear(res)
      success(res)
    },
    me: (req, res) => success(res, { user: req.user, playgroundEnabled: config.playgroundEnabled }),
    async profile(req, res) {
      success(res, { user: await auth.updateProfile(req.user.id, req.input) })
    },
    async password(req, res) {
      const session = await auth.changePassword(req.user, req.input)
      await publish(req.user.id, 'session:password-changed', {})
      await authenticate(res, session)
    },
  }
}
