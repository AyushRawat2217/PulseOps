import { Router } from 'express'
import { monitorController } from '../controllers/monitors.js'
import { listIncidents } from '../repositories/incidents.js'
import { rangeInput } from '../validators/analytics.js'
import { paginationInput } from '../validators/pagination.js'
import { requestManualCheck } from '../services/scheduling.js'
import { success } from '../utils/http.js'
import { validate } from '../middleware/validate.js'
import { idInput, listInput, monitorInput } from '../validators/monitors.js'

export function monitorRoutes(monitors, authenticate, db, analytics) {
  const router = Router()
  const controller = monitorController(monitors)
  router.use(authenticate)
  router.get('/', listInput, validate, controller.list)
  router.post('/', monitorInput(), validate, controller.create)
  router.get('/:id', idInput, validate, controller.get)
  router.patch('/:id', idInput, monitorInput(true), validate, controller.edit)
  router.delete('/:id', idInput, validate, controller.archive)
  router.post('/:id/pause', idInput, validate, controller.setActive(false))
  router.post('/:id/resume', idInput, validate, controller.setActive(true))
  router.post('/:id/check', idInput, validate, async (req, res) => {
    success(res, await requestManualCheck(db, req.user.id, req.input.id), 202, 'Monitoring check queued.')
  })
  router.get('/:id/checks', idInput, rangeInput, paginationInput, validate, async (req, res) => {
    await monitors.get(req.user.id, req.input.id)
    success(res, await analytics.checks(req.input.id, req.input))
  })
  router.get('/:id/analytics', idInput, rangeInput, validate, async (req, res) => {
    await monitors.get(req.user.id, req.input.id)
    success(res, await analytics.overview(req.user.id, req.input.id, req.input.range))
  })
  router.get('/:id/incidents', idInput, paginationInput, validate, async (req, res) => {
    await monitors.get(req.user.id, req.input.id)
    success(res, await listIncidents(db, req.user.id, { ...req.input, monitorId: req.input.id }))
  })
  return router
}
