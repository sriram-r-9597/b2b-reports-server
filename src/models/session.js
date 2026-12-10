import mongoose from 'mongoose'

const sessionSchema = new mongoose.Schema({
  _id: { type: String },
  account: { type: mongoose.Schema.Types.ObjectId, ref: 'Account', required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
})

export const Session = mongoose.model('Session', sessionSchema)
