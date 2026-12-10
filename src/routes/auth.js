import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { getSession, login, logout, signup } from '../controllers/auth-controller.js'
import { requireTrustedOrigin } from '../middleware/auth.js'

export function createAuthRouter() {
  const router = Router()
  const limit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 15,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Too many attempts. Try again in 15 minutes.' },
  })

  router.use((_request, response, next) => { response.set('Cache-Control', 'no-store'); next() })
  router.get('/session', getSession)
  router.post('/signup', requireTrustedOrigin, limit, signup)
  router.post('/login', requireTrustedOrigin, limit, login)
  router.post('/logout', requireTrustedOrigin, logout)
  return router
}
