import { log } from './log.js'

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

export function success(response, data = {}, status = 200, message) {
  return response.status(status).json({ success: true, data, ...(message && { message }) })
}

export function handleError(error, req, res, next) {
  if (res.headersSent) return next(error)
  if (error.type === 'entity.parse.failed') error = new ApiError(400, 'INVALID_JSON', 'The request body must be valid JSON.')
  if (error.type === 'entity.too.large') error = new ApiError(413, 'BODY_TOO_LARGE', 'The request body is too large.')
  if (!(error instanceof ApiError)) {
    log('error', 'api.error', { requestId: req.id, code: error.code || error.name })
    error = new ApiError(500, 'INTERNAL_ERROR', 'An unexpected error occurred.')
  }
  res.status(error.status).json({ success: false, error: { code: error.code, message: error.message, details: error.details } })
}
