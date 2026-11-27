import { query } from 'express-validator'

export const paginationInput = [
  query('page').optional().isInt({ min: 1, max: 1000 }).withMessage('Choose a page from 1 to 1000.').toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Choose a page size from 1 to 100.').toInt(),
]
