import { readFileSync } from 'node:fs'
import { parse } from 'csv-parse/sync'

export const templateUrl = new URL('../../templates/Project Report template.csv', import.meta.url)

const [headings] = parse(readFileSync(templateUrl), { bom: true, skip_empty_lines: true })
export const trainingStatuses = ['Training yet to start', 'In Progress', 'Completed']
const columns = [
  ['financialYear', 'text'],
  ['clientName', 'text'],
  ['trainingProgramName', 'text'],
  ['description', 'textarea'],
  ['deliveryManagers', 'text'],
  ['totalBatches', 'integer'],
  ['totalLearners', 'integer'],
  ['durationHours', 'number'],
  ['hoursPerDay', 'number'],
  ['durationDays', 'number'],
  ['startDate', 'date'],
  ['endDate', 'date'],
  ['status', 'select'],
  ['trainers', 'text'],
  ['deliveryMode', 'text'],
  ['deliveryOutcome', 'textarea'],
  ['positives', 'textarea'],
  ['negatives', 'textarea'],
  ['feedbackProof', 'text'],
]

if (headings.length !== columns.length) {
  throw new Error('The project CSV template must have ' + columns.length + ' columns.')
}

export const projectFields = columns.map(([key, type], index) => ({
  key, type, optional: ['positives', 'negatives'].includes(key), label: headings[index],
  ...(key === 'status' ? { options: trainingStatuses } : {}),
}))

export const maxFieldLength = 4000
export const maxImportRows = 1000
export const maxCsvBytes = 1024 * 1024
