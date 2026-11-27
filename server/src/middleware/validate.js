import { matchedData, validationResult } from 'express-validator'
import { ApiError } from '../utils/http.js'

export function validate(req, res, next) {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    const details = errors.array({ onlyFirstError: true }).map(({ path, msg }) => ({ field: path, message: msg }))
    return next(new ApiError(422, 'VALIDATION_ERROR', details[0].message, details))
  }
  req.input = matchedData(req)
  next()
}
