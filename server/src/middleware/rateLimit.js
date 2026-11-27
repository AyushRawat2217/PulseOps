import rateLimit from 'express-rate-limit'
import { ApiError } from '../utils/http.js'

export function requestLimit(windowMs, limit, options = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res, next) => next(new ApiError(429, 'RATE_LIMITED', 'Too many requests. Please try again later.')),
    ...options,
  })
}
