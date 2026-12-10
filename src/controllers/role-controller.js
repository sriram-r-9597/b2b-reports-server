import mongoose from 'mongoose'
import { Role } from '../models/role.js'
import { User } from '../models/user.js'

function roleDto({ id, name }) {
  return { id, name }
}

export async function listRoles(_request, response) {
  const roles = await Role.find().sort({ nameKey: 1 })
  response.json(roles.map(roleDto))
}

async function saveRole(request, response, id) {
  const name = typeof request.body?.name === 'string' ? request.body.name.trim() : ''
  if (!name || name.length > 80) {
    return response.status(400).json({ message: 'Enter a role name between 1 and 80 characters.' })
  }

  try {
    const fields = { name, nameKey: name.toLowerCase() }
    const role = id
      ? await Role.findByIdAndUpdate(id, fields, { new: true, runValidators: true })
      : await Role.create(fields)
    if (!role) return response.status(404).json({ message: 'Role not found.' })
    response.status(id ? 200 : 201).json(roleDto(role))
  } catch (error) {
    if (error.code !== 11000) throw error
    response.status(409).json({ message: 'A role with that name already exists.' })
  }
}

export function createRole(request, response) {
  return saveRole(request, response)
}

export function updateRole(request, response) {
  const { id } = request.params
  if (!mongoose.isObjectIdOrHexString(id)) {
    return response.status(400).json({ message: 'Invalid role ID.' })
  }
  return saveRole(request, response, id)
}

export async function deleteRole(request, response) {
  const { id } = request.params
  if (!mongoose.isObjectIdOrHexString(id)) {
    return response.status(400).json({ message: 'Invalid role ID.' })
  }
  if (await User.exists({ role: id })) {
    return response.status(409).json({ message: 'Reassign the users with this role before deleting it.' })
  }
  const role = await Role.findByIdAndDelete(id)
  if (!role) return response.status(404).json({ message: 'Role not found.' })
  response.sendStatus(204)
}
