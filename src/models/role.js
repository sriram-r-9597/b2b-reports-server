import mongoose from 'mongoose'

const roleSchema = new mongoose.Schema({
  name: { type: String, required: true, maxlength: 80 },
  nameKey: { type: String, required: true, unique: true, select: false },
}, { timestamps: true })

export const Role = mongoose.model('Role', roleSchema)
