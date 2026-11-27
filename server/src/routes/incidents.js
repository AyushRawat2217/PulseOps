import { Router } from 'express'
import { body, query } from 'express-validator'
import { validate } from '../middleware/validate.js'
import { success } from '../utils/http.js'
import { idInput } from '../validators/monitors.js'
import { paginationInput } from '../validators/pagination.js'

export function incidentRoutes(incidents, authenticate) {
  const router = Router()
  const status = query('status').optional().isIn(['OPEN', 'ACKNOWLEDGED', 'RESOLVED']).withMessage('Choose a valid incident status.')
  router.use(authenticate)
  router.get('/', paginationInput, status, validate, async (req, res) => {
    success(res, await incidents.list(req.user.id, req.input))
  })
  router.get('/:id', idInput, validate, async (req, res) => {
    success(res, await incidents.get(req.user.id, req.input.id))
  })
  router.post('/:id/acknowledge', idInput, validate, async (req, res) => {
    await incidents.acknowledge(req.user.id, req.input.id)
    success(res, {}, 200, 'Incident acknowledged.')
  })
  router.post('/:id/notes', idInput, body('message').isString().bail().trim().isLength({ min: 1, max: 2000 }).withMessage('Enter a note of 1 to 2000 characters.'), validate, async (req, res) => {
    await incidents.note(req.user.id, req.input.id, req.input.message)
    success(res, {}, 201, 'Note added.')
  })
  return router
}
