import { ApiError } from '../utils/http.js'

export function sessionCookieName(config) {
  return config.production ? '__Host-pulseops_session' : 'pulseops_session'
}

export function sessionCookies(config, auth) {
  const name = sessionCookieName(config)
  const options = { httpOnly: true, sameSite: 'lax', secure: config.production, path: '/' }

  return {
    set(res, token) {
      res.cookie(name, token, { ...options, maxAge: auth.sessionSeconds * 1000 })
    },
    clear(res) {
      res.clearCookie(name, options)
    },
    async authenticate(req, res, next) {
      const token = req.cookies[name]
      if (!token) throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to access your workspace.')
      Object.assign(req, await auth.verify(token))
      next()
    },
  }
}
