import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { Account } from '../models/account.js'
import { endSession, readAccount, startSession } from '../middleware/auth.js'

const deriveKey = promisify(scrypt)
const scryptOptions = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const asString = (value) => typeof value === 'string' ? value : ''
const hashCode = (value) => createHash('sha256').update(value).digest()

function publicAccount(account) {
  return { id: String(account._id), name: account.name, email: account.email, access: account.access }
}

export async function signup(request, response) {
  const name = asString(request.body?.name).trim()
  const email = asString(request.body?.email).trim().toLowerCase()
  const password = asString(request.body?.password)
  const signupCode = asString(request.body?.signupCode).trim()
  if (!name || name.length > 100 || email.length > 254 || !emailPattern.test(email) || password.length < 12 || password.length > 128) {
    return response.status(400).json({ message: 'Enter a name, a valid email, and a password of 12 to 128 characters.' })
  }

  const configuredCode = request.app.locals.config.internalSignupCode
  if (signupCode && (!configuredCode || !timingSafeEqual(hashCode(signupCode), hashCode(configuredCode)))) {
    return response.status(403).json({ message: 'The Internal signup code is invalid.' })
  }

  const salt = randomBytes(16).toString('hex')
  const key = await deriveKey(password, salt, 64, scryptOptions)
  let account
  try {
    account = await Account.create({
      name, email, passwordHash: salt + ':' + key.toString('hex'), access: signupCode ? 'internal' : 'client',
    })
  } catch (error) {
    if (error.code !== 11000) throw error
    return response.status(409).json({ message: 'Could not create an account with these details.' })
  }
  await startSession(request, response, account)
  response.status(201).json({ account: publicAccount(account) })
}

export async function login(request, response) {
  const email = asString(request.body?.email).trim().toLowerCase()
  const password = asString(request.body?.password)
  if (!email || email.length > 254 || !password || password.length > 128) {
    return response.status(401).json({ message: 'The email or password is incorrect.' })
  }

  const account = await Account.findOne({ email }).select('+passwordHash').lean()
  const [salt, expected] = (account?.passwordHash ?? '0'.repeat(32) + ':' + '0'.repeat(128)).split(':')
  const key = await deriveKey(password, salt, 64, scryptOptions)
  if (!account || !timingSafeEqual(key, Buffer.from(expected, 'hex'))) {
    return response.status(401).json({ message: 'The email or password is incorrect.' })
  }
  await startSession(request, response, account)
  response.json({ account: publicAccount(account) })
}

export async function getSession(request, response) {
  const account = await readAccount(request)
  response.json({ account: account ? publicAccount(account) : null })
}

export async function logout(request, response) {
  await endSession(request, response)
  response.sendStatus(204)
}
