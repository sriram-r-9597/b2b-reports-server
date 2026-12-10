import mongoose from 'mongoose'

const accountSchema = new mongoose.Schema({
  name: { type: String, required: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
  access: { type: String, enum: ['client', 'internal'], required: true },
}, { timestamps: true })

export const Account = mongoose.model('Account', accountSchema)
