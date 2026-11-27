import { body, param, query } from 'express-validator'

export const idInput = param('id').isUUID(4).withMessage('The record ID is invalid.')

export const listInput = [
  query('search').optional().isString().bail().trim().isLength({ max: 100 }).withMessage('Search must contain 100 characters or less.'),
  query('status').optional().isIn(['PENDING', 'UP', 'DEGRADED', 'DOWN', 'PAUSED']).withMessage('Choose a valid monitor status.'),
  query('sort').optional().isIn(['newest', 'name', 'lastChecked']).withMessage('Choose a valid sort order.'),
  query('page').optional().isInt({ min: 1, max: 1000 }).withMessage('Choose a page from 1 to 1000.').toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Choose a page size from 1 to 100.').toInt(),
]

export function monitorInput(partial = false) {
  const monitorName = body('name').isString().bail().trim().isLength({ min: 1, max: 100 }).withMessage('Name must contain 1 to 100 characters.')
  const url = body('url').isString().bail().trim().isLength({ min: 1, max: 2048 }).withMessage('Enter a valid endpoint URL.')
  const count = (field, min, max, message) => body(field).optional().isInt({ min, max }).withMessage(message).toInt()

  return [
    partial ? monitorName.optional() : monitorName,
    partial ? url.optional() : url,
    body('description').optional().isString().bail().trim().isLength({ max: 1000 }).withMessage('Description must contain 1000 characters or less.'),
    body('method').optional().isIn(['GET', 'HEAD']).withMessage('Choose GET or HEAD.'),
    body('intervalSeconds').optional().isIn([30, 60, 300, 600, 900]).withMessage('Choose a supported monitoring interval.').toInt(),
    count('timeoutMs', 1000, 30000, 'Timeout must be between 1 and 30 seconds.'),
    count('expectedStatusMin', 100, 599, 'Enter a valid minimum HTTP status.'),
    count('expectedStatusMax', 100, 599, 'Enter a valid maximum HTTP status.'),
    count('failureThreshold', 1, 10, 'Failure threshold must be between 1 and 10.'),
    count('recoveryThreshold', 1, 10, 'Recovery threshold must be between 1 and 10.'),
    body('latencyThresholdMs').optional().custom((value) => value === null || (Number.isInteger(value) && value >= 1 && value <= 30000))
      .withMessage('Latency threshold must be between 1 and 30000 milliseconds.'),
  ]
}
