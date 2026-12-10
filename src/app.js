import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { apiRouter } from './routes/api.js'
import { createAuthRouter } from './routes/auth.js'

export function createApp(config) {
  const app = express()
  app.locals.config = config

  app.disable('x-powered-by')
  app.set('trust proxy', config.trustProxyHops ?? 0)
  app.use(helmet())
  app.use(cors({ origin: config.clientOrigin, credentials: true }))
  app.use(express.json())

  app.use('/api/auth', createAuthRouter())
  app.use('/api', apiRouter)

  app.use((_request, response) => {
    response.status(404).json({ message: 'Route not found' })
  })

  app.use((error, _request, response, next) => {
    if (response.headersSent) return next(error)
    const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 500
      ? error.status
      : 500
    if (status === 500) console.error('Request failed', error.name)
    const message = status === 413 ? 'The upload exceeds the allowed size.' : status === 500 ? 'Internal server error' : 'Invalid request'
    response.status(status).json({ message })
  })

  return app
}
