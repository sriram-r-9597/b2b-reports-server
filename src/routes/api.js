import { Router, text } from 'express'
import { maxCsvBytes } from '../config/project-template.js'
import { getHealth } from '../controllers/health-controller.js'
import { createRole, deleteRole, listRoles, updateRole } from '../controllers/role-controller.js'
import {
  createProjectReport, downloadProjectTemplate, getProjectFields, getProjectReport,
  importProjectReports, listProjectReports, updateProjectReport,
} from '../controllers/project-report-controller.js'
import { createUser, deleteUser, listUsers, updateUser } from '../controllers/user-controller.js'
import { requireInternal } from '../middleware/auth.js'

export const apiRouter = Router()
apiRouter.get('/health', getHealth)
apiRouter.use((_request, response, next) => { response.set('Cache-Control', 'no-store'); next() })
apiRouter.use(requireInternal)
apiRouter.route('/roles').get(listRoles).post(createRole)
apiRouter.route('/roles/:id').put(updateRole).delete(deleteRole)
apiRouter.route('/users').get(listUsers).post(createUser)
apiRouter.route('/users/:id').put(updateUser).delete(deleteUser)
apiRouter.route('/project-reports').get(listProjectReports).post(createProjectReport)
apiRouter.get('/project-reports/fields', getProjectFields)
apiRouter.get('/project-reports/template', downloadProjectTemplate)
apiRouter.post('/project-reports/import', text({ type: 'text/csv', limit: maxCsvBytes }), importProjectReports)
apiRouter.route('/project-reports/:id').get(getProjectReport).put(updateProjectReport)
