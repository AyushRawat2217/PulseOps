import { Router } from 'express'
import { body } from 'express-validator'
import { validate } from '../middleware/validate.js'
import { scenarios } from '../services/playground.js'
import { success } from '../utils/http.js'

export function playgroundRoutes(playground, authenticate) {
  const router = Router()
  router.use(authenticate)
  router.get('/', async (req, res) => success(res, await playground.get(req.user.id)))
  router.post('/', async (req, res) => success(res, { monitor: await playground.create(req.user.id) }, 201))
  router.patch('/', body('scenario').isIn(scenarios).withMessage('Choose a supported playground scenario.'), validate, async (req, res) => {
    success(res, { monitor: await playground.setScenario(req.user.id, req.input.scenario) })
  })
  router.post('/check', async (req, res) => success(res, await playground.check(req.user.id), 202))
  return router
}
