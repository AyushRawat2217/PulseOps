import { query } from 'express-validator'

export const ranges = {
  '1h': { seconds: 3600, bucket: '5 minutes' },
  '24h': { seconds: 86400, bucket: '1 hour' },
  '7d': { seconds: 604800, bucket: '6 hours' },
  '30d': { seconds: 2592000, bucket: '1 day' },
}

export const rangeInput = query('range').optional().isIn(Object.keys(ranges)).withMessage('Choose a range of 1h, 24h, 7d, or 30d.')
