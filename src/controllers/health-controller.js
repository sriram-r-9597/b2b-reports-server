import { getDatabaseStatus } from '../models/database-status.js'

export function getHealth(_request, response) {
  const database = getDatabaseStatus()
  const ready = database === 'connected'
  response.status(ready ? 200 : 503).json({
    status: ready ? 'ok' : 'unavailable',
    database,
  })
}
