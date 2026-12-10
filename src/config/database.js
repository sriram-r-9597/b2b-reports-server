import mongoose from 'mongoose'
import { resolveWindowsMongoUri } from './windows-mongo-dns.js'

export async function connectDatabase(uri) {
  const options = { serverSelectionTimeoutMS: 5000 }
  try {
    return await mongoose.connect(uri, options)
  } catch (error) {
    if (process.platform !== 'win32' || !uri.startsWith('mongodb+srv://')
      || error.syscall !== 'querySrv' || !['ECONNREFUSED', 'EREFUSED', 'ETIMEOUT'].includes(error.code)) {
      throw error
    }
  }

  let resolvedUri
  try {
    resolvedUri = await resolveWindowsMongoUri(uri)
  } catch {
    throw new Error('MongoDB SRV lookup failed in Node and Windows DNS.')
  }
  return mongoose.connect(resolvedUri, options)
}
