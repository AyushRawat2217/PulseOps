import { Router } from 'express'
import { body, param } from 'express-validator'
import { validate } from '../middleware/validate.js'
import { success } from '../utils/http.js'
import { idInput } from '../validators/monitors.js'

const slugPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/
const slugMessage = 'Use 3 to 64 lowercase letters, digits, or single hyphens for the address.'

function pageInput(partial) {
  const name = body('name').isString().bail().trim().isLength({ min: 1, max: 100 }).withMessage('Enter a page title of 1 to 100 characters.')
  const slug = body('slug').isString().bail().trim().isLength({ min: 3, max: 64 }).matches(slugPattern).withMessage(slugMessage)
  return [
    partial ? name.optional() : name,
    partial ? slug.optional() : slug,
    body('description').optional().isString().bail().trim().isLength({ max: 1000 }).withMessage('Description must be 1000 characters or less.'),
    body('published').optional().isBoolean({ strict: true }).withMessage('Choose whether the page is published.'),
    body('components').optional().isArray({ max: 20 }).withMessage('Select up to 20 monitors.'),
    body('components.*.monitorId').isUUID(4).withMessage('Choose a valid monitor.'),
    body('components.*.publicName').isString().bail().trim().isLength({ min: 1, max: 100 }).withMessage('Enter a public service name of 1 to 100 characters.'),
  ]
}

export function statusPageRoutes(pages, authenticate) {
  const router = Router()
  router.use(authenticate)
  router.get('/', async (req, res) => success(res, { pages: await pages.list(req.user.id) }))
  router.post('/', pageInput(false), validate, async (req, res) => success(res, { page: await pages.create(req.user.id, req.input) }, 201))
  router.get('/:id', idInput, validate, async (req, res) => success(res, { page: await pages.get(req.user.id, req.input.id) }))
  router.patch('/:id', idInput, pageInput(true), validate, async (req, res) => {
    const { id, ...input } = req.input
    success(res, { page: await pages.update(req.user.id, id, input) })
  })
  router.delete('/:id', idInput, validate, async (req, res) => {
    await pages.remove(req.user.id, req.input.id)
    success(res)
  })
  return router
}

export function publicStatusRoutes(pages) {
  const router = Router()
  router.get('/:slug', param('slug').matches(slugPattern).isLength({ min: 3, max: 64 }).withMessage(slugMessage), validate, async (req, res) => {
    success(res, { page: await pages.publicView(req.input.slug) })
  })
  return router
}
