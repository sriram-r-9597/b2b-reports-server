import mongoose from 'mongoose'
import { createApp } from './app.js'
import { connectDatabase } from './config/database.js'
import { readConfig } from './config/env.js'
import { Account } from './models/account.js'
import { Session } from './models/session.js'

async function start() {
  const config = readConfig()
  try {
    await connectDatabase(config.mongoUri)
  } catch (error) {
    if (error.message === 'MongoDB SRV lookup failed in Node and Windows DNS.') throw error
    const reason = error.syscall === 'querySrv' ? 'SRV DNS lookup' : error.name
    throw new Error(`MongoDB connection failed (${reason}${error.code ? ' / ' + error.code : ''}).`)
  }

  try {
    await Promise.all([Account.init(), Session.init()])
  } catch {
    await mongoose.disconnect()
    throw new Error('Could not initialize account and session indexes.')
  }
  const app = createApp(config)
  const server = app.listen(config.port, '0.0.0.0', () => {
    console.log(`API listening on port ${config.port}`)
  })

  server.once('error', async (error) => {
    console.error(`API listener failed (${error.code ?? error.name})`)
    process.exitCode = 1
    await mongoose.disconnect()
  })

  function shutdown() {
    server.close(async (error) => {
      try {
        await mongoose.disconnect()
      } catch {
        process.exitCode = 1
      }
      if (error) process.exitCode = 1
    })
  }

  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)
}

start().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
