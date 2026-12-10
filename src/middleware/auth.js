import { createHash, randomBytes } from 'node:crypto'
import { Account } from '../models/account.js'
import { Session } from '../models/session.js'

const sessionDuration = 7 * 24 * 60 * 60 * 1000
const digest = (value) => createHash('sha256').update(value).digest('hex')

function cookieSettings(config) {
  return {
    name: config.secureCookies ? '__Host-anylytics' : 'anylytics_session',
    options: { httpOnly: true, secure: Boolean(config.secureCookies), sameSite: config.crossSiteCookies ? 'none' : 'lax', path: '/' },
  }
}

function sessionId(request) {
  const { name } = cookieSettings(request.app.locals.config)
  const entry = request.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith(name + '='))
  const token = entry?.slice(name.length + 1)
  return token && /^[a-f0-9]{64}$/.test(token) ? digest(token) : null
}

export async function readAccount(request) {
  const id = sessionId(request)
  if (!id) return null
  const session = await Session.findOne({ _id: id, expiresAt: { $gt: new Date() } }).lean()
  return session ? Account.findById(session.account).lean() : null
}

export async function startSession(request, response, account) {
  const previous = sessionId(request)
  const token = randomBytes(32).toString('hex')
  if (previous) await Session.deleteOne({ _id: previous })
  await Session.create({ _id: digest(token), account: account._id, expiresAt: new Date(Date.now() + sessionDuration) })
  const { name, options } = cookieSettings(request.app.locals.config)
  response.cookie(name, token, { ...options, maxAge: sessionDuration })
}

export async function endSession(request, response) {
  const id = sessionId(request)
  if (id) await Session.deleteOne({ _id: id })
  const { name, options } = cookieSettings(request.app.locals.config)
  response.clearCookie(name, options)
}

export function requireTrustedOrigin(request, response, next) {
  if (request.get('origin') !== request.app.locals.config.clientOrigin) {
    return response.status(403).json({ message: 'Request origin is not allowed.' })
  }
  next()
}

export async function requireInternal(request, response, next) {
  const account = await readAccount(request)
  if (!account) return response.status(401).json({ message: 'Sign in to continue.' })
  if (account.access !== 'internal') return response.status(403).json({ message: 'Internal access is required.' })
  if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return requireTrustedOrigin(request, response, next)
  next()
}
