import { fileURLToPath } from 'node:url'
import { parse } from 'csv-parse/sync'
import mongoose from 'mongoose'
import { maxFieldLength, maxImportRows, projectFields, templateUrl, trainingStatuses } from '../config/project-template.js'
import { ProjectReport } from '../models/project-report.js'

function normalizeDate(value) {
  const dayFirst = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value)
  const iso = dayFirst ? [dayFirst[3], dayFirst[2], dayFirst[1]].join('-') : value
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || iso.startsWith('0000')) return null
  const date = new Date(iso + 'T00:00:00Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === iso ? iso : null
}

export function validateProject(input) {
  const rawStatus = typeof input?.status === 'string' ? input.status.trim().toLowerCase() : ''
  const status = trainingStatuses.find((option) => option.toLowerCase() === rawStatus)
  if (!status) return { error: 'Training Status must be Training yet to start, In Progress, or Completed.' }
  const project = { status }

  for (const { key, label, type, optional } of projectFields) {
    if (key === 'status') continue
    const raw = input?.[key]
    const value = typeof raw === 'string' || typeof raw === 'number' ? String(raw).trim() : ''
    if (key === 'deliveryOutcome' && status !== 'Completed' && (!value && (raw == null || typeof raw === 'string'))) {
      project.deliveryOutcome = 'Not Applicable'
      continue
    }
    if (key === 'endDate' && !value) {
      if (raw != null && typeof raw !== 'string') return { error: label + ' must be a valid date.' }
      if (status === 'Completed') return { error: label + ' is required for Completed training.' }
      continue
    }
    if (optional && !value) {
      if (raw === '') project[key] = ''
      continue
    }
    if (!value) return { error: label + ' is required.' }

    if (type === 'integer' || type === 'number') {
      const number = Number(value)
      if (!/^\d+(?:\.\d+)?$/.test(value) || !Number.isFinite(number)
        || (type === 'integer' && (!/^\d+$/.test(value) || !Number.isSafeInteger(number)))) {
        return { error: label + (type === 'integer' ? ' must be a non-negative whole number.' : ' must be a non-negative number.') }
      }
      project[key] = number
    } else if (type === 'date') {
      project[key] = normalizeDate(value)
      if (!project[key]) return { error: label + ' must be a valid date in YYYY-MM-DD or DD/MM/YYYY format.' }
    } else {
      if (value.length > maxFieldLength) return { error: label + ' must be 4,000 characters or fewer.' }
      project[key] = value
    }
  }

  if (project.endDate && project.endDate < project.startDate) return { error: 'Training End Date must be on or after Training Start Date.' }
  return { project }
}

export function getProjectFields(_request, response) {
  response.json(projectFields)
}

export function downloadProjectTemplate(_request, response, next) {
  response.download(fileURLToPath(templateUrl), 'Project Report template.csv', (error) => {
    if (error) next(error)
  })
}

export async function listProjectReports(_request, response) {
  response.json(await ProjectReport.find().sort({ createdAt: -1, _id: -1 }).lean())
}

export async function getProjectReport(request, response) {
  const { id } = request.params
  if (!mongoose.isObjectIdOrHexString(id)) {
    return response.status(404).json({ message: 'Project report not found.' })
  }
  const report = await ProjectReport.findById(id).lean()
  if (!report) return response.status(404).json({ message: 'Project report not found.' })
  response.json(report)
}

export async function createProjectReport(request, response) {
  const { project, error } = validateProject(request.body)
  if (error) return response.status(400).json({ message: error })
  response.status(201).json(await ProjectReport.create(project))
}

export async function updateProjectReport(request, response) {
  const { id } = request.params
  if (!mongoose.isObjectIdOrHexString(id)) {
    return response.status(404).json({ message: 'Project report not found.' })
  }
  const { project, error } = validateProject(request.body)
  if (error) return response.status(400).json({ message: error })

  const update = project.endDate
    ? { $set: project }
    : { $set: project, $unset: { endDate: '' } }
  const report = await ProjectReport.findByIdAndUpdate(id, update, { new: true, runValidators: true }).lean()
  if (!report) return response.status(404).json({ message: 'Project report not found.' })
  response.json(report)
}

export async function importProjectReports(request, response) {
  if (typeof request.body !== 'string' || !request.body.trim()) {
    return response.status(400).json({ message: 'Upload a CSV file with at least one project.' })
  }

  let records
  try {
    records = parse(request.body, {
      bom: true,
      trim: true,
      skip_empty_lines: true,
      relax_column_count: true,
      max_record_size: 128 * 1024,
      info: true,
    })
  } catch (error) {
    const location = Number.isInteger(error.lines) ? ' at line ' + error.lines : ''
    return response.status(400).json({ message: 'Invalid CSV formatting' + location + '.' })
  }

  const [header, ...rows] = records
  const fields = header?.record.length === 17 ? projectFields.filter(field => !field.optional) : projectFields
  if (!header || header.record.length !== fields.length
    || fields.some(({ key, label }, index) => {
      const heading = header.record[index]
      return heading !== label && !(key === 'status' && heading.toLowerCase() === 'status')
    })) {
    return response.status(400).json({ message: 'The CSV headings must match the downloaded template in the same order.' })
  }

  const populatedRows = rows.filter(({ record }) => record.some((value) => value.trim()))
  if (!populatedRows.length || populatedRows.length > maxImportRows) {
    return response.status(400).json({ message: 'Upload between 1 and 1,000 project rows per CSV.' })
  }

  const projects = []
  for (const { record, info } of populatedRows) {
    const line = 'CSV line ' + info.lines + ': '
    if (record.length !== fields.length) {
      return response.status(400).json({ message: line + 'Expected ' + fields.length + ' columns.' })
    }
    const input = Object.fromEntries(fields.map(({ key }, index) => [key, record[index]]))
    const { project, error } = validateProject(input)
    if (error) return response.status(400).json({ message: line + error })
    projects.push(project)
  }

  await ProjectReport.insertMany(projects)
  response.status(201).json({ imported: projects.length })
}
