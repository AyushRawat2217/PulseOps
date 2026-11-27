import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { ApiError, success } from '../utils/http.js'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

export function csrfProtection(config) {
  const cookieName = config.production ? '__Host-pulseops_csrf' : 'pulseops_csrf'
  const signature = (nonce) => createHmac('sha256', config.jwtSecret).update(`csrf:${nonce}`).digest('base64url')

  function issue(req, res) {
    const existing = req.cookies[cookieName]
    const [current] = typeof existing === 'string' ? existing.split('.') : []
    const nonce = current && /^[\w-]{43}$/.test(current) && existing === `${current}.${signature(current)}`
      ? current : randomBytes(32).toString('base64url')
    res.cookie(cookieName, `${nonce}.${signature(nonce)}`, { httpOnly: true, secure: config.production, sameSite: 'strict', path: '/', maxAge: 3_600_000 })
    success(res, { token: nonce })
  }

  function verify(req, res, next) {
    if (SAFE_METHODS.has(req.method)) return next()
    const origin = req.get('origin')
    if ((origin && origin !== config.clientOrigin) || req.get('sec-fetch-site') === 'cross-site') {
      return next(new ApiError(403, 'ORIGIN_NOT_ALLOWED', 'This request origin is not allowed.'))
    }

    const token = req.get('x-csrf-token')
    const cookie = req.cookies[cookieName]
    if (token && /^[\w-]{43}$/.test(token) && cookie) {
      const expected = Buffer.from(`${token}.${signature(token)}`)
      const received = Buffer.from(cookie)
      if (expected.length === received.length && timingSafeEqual(expected, received)) return next()
    }

    next(new ApiError(403, 'INVALID_CSRF_TOKEN', 'Your request token expired. Please try again.'))
  }

  return { issue, verify }
}
