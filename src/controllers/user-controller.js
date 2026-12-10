import mongoose from 'mongoose'
import { Role } from '../models/role.js'
import { User } from '../models/user.js'

function userDto({ id, username, email, role }) {
  return {
    id,
    username,
    email,
    role: role ? { id: role.id, name: role.name } : null,
  }
}

function readUser(body) {
  const username = typeof body?.username === 'string' ? body.username.trim() : ''
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  const role = typeof body?.roleId === 'string' ? body.roleId : ''

  if (!username || username.length > 100) return { message: 'Enter a user name between 1 and 100 characters.' }
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { message: 'Enter a valid email address.' }
  if (!mongoose.isObjectIdOrHexString(role)) return { message: 'Choose a role.' }
  return { fields: { username, email, role } }
}

export async function listUsers(_request, response) {
  const users = await User.find().sort({ username: 1, _id: 1 }).populate('role', 'name')
  response.json(users.map(userDto))
}

async function saveUser(request, response, id) {
  const { fields, message } = readUser(request.body)
  if (!fields) return response.status(400).json({ message })
  if (!(await Role.exists({ _id: fields.role }))) {
    return response.status(400).json({ message: 'Choose an existing role.' })
  }

  try {
    const user = id
      ? await User.findByIdAndUpdate(id, fields, { new: true, runValidators: true })
      : await User.create(fields)

    if (!user) return response.status(404).json({ message: 'User not found.' })
    await user.populate('role', 'name')
    response.status(id ? 200 : 201).json(userDto(user))
  } catch (error) {
    if (error.code !== 11000) throw error
    response.status(409).json({ message: 'A user with that email already exists.' })
  }
}

export function createUser(request, response) {
  return saveUser(request, response)
}

export function updateUser(request, response) {
  if (!mongoose.isObjectIdOrHexString(request.params.id)) {
    return response.status(400).json({ message: 'Invalid user ID.' })
  }
  return saveUser(request, response, request.params.id)
}

export async function deleteUser(request, response) {
  if (!mongoose.isObjectIdOrHexString(request.params.id)) {
    return response.status(400).json({ message: 'Invalid user ID.' })
  }

  const user = await User.findByIdAndDelete(request.params.id)
  if (!user) return response.status(404).json({ message: 'User not found.' })
  response.sendStatus(204)
}
