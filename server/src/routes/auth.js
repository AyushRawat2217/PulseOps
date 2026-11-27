import { Router } from 'express'
import { authController } from '../controllers/auth.js'
import { requestLimit } from '../middleware/rateLimit.js'
import { validate } from '../middleware/validate.js'
import { loginInput, passwordInput, profileInput, registerInput } from '../validators/auth.js'

export function authRoutes(auth, cookies, csrf, publish, config) {
  const router = Router()
  const controller = authController(auth, cookies, publish, config)
  const authLimit = requestLimit(15 * 60_000, 20)

  router.get('/csrf', csrf.issue)
  router.post('/register', authLimit, registerInput, validate, controller.register)
  router.post('/login', authLimit, loginInput, validate, controller.login)
  router.use(cookies.authenticate)
  router.post('/logout', controller.logout)
  router.get('/me', controller.me)
  router.patch('/profile', profileInput, validate, controller.profile)
  router.patch('/password', authLimit, passwordInput, validate, controller.password)
  return router
}
