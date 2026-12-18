import mongoose from 'mongoose'
import { maxFieldLength, projectFields, trainingStatuses } from '../config/project-template.js'

const fields = Object.fromEntries(projectFields.map(({ key, type, optional }) => [
  key,
  type === 'integer' || type === 'number'
    ? { type: Number, required: true, min: 0 }
    : { type: String, required: !optional, maxlength: maxFieldLength },
]))
fields.status.enum = trainingStatuses
fields.endDate.required = function () { return this.status === 'Completed' }

const projectReportSchema = new mongoose.Schema(fields, { timestamps: true })

export const ProjectReport = mongoose.model('ProjectReport', projectReportSchema)
