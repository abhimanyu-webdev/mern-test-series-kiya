import { Router } from 'express'
import {
  createStudent,
  deleteStudent,
  listStudents,
  getStudentCreationOptions,
  updateStudent,
} from '../../controllers/admin/studentController.js'
import {
  assignTestSeriesToStudent,
  getStudentWalletForAdmin,
  grantTokensToStudent,
  listAssignableStudents,
  listAssignableTestSeries,
  revokeStudentTestAssignment,
} from '../../controllers/admin/studentWalletController.js'
import asyncHandler from '../../middleware/asyncHandler.js'
import { authorizeAdminPermission } from '../../middleware/authorizeAdminPermission.js'
import protect from '../../middleware/authMiddleware.js'

const router = Router()

router.use(protect)
router.get('/assignable-test-series', authorizeAdminPermission('testSeries.assignStudents'), asyncHandler(listAssignableTestSeries))
router.get('/assignable-students', authorizeAdminPermission('testSeries.assignStudents'), asyncHandler(listAssignableStudents))
router.get('/options', authorizeAdminPermission('students.view'), asyncHandler(getStudentCreationOptions))
router.get('/', authorizeAdminPermission('students.view'), asyncHandler(listStudents))
router.post('/', authorizeAdminPermission('students.create'), asyncHandler(createStudent))
router.get('/:id/wallet', authorizeAdminPermission('students.view'), asyncHandler(getStudentWalletForAdmin))
router.post('/:id/wallet/grants', authorizeAdminPermission('students.update'), asyncHandler(grantTokensToStudent))
router.post('/:id/test-assignments', authorizeAdminPermission('testSeries.assignStudents'), asyncHandler(assignTestSeriesToStudent))
router.delete('/:id/test-assignments/:assignmentId', authorizeAdminPermission('testSeries.assignStudents'), asyncHandler(revokeStudentTestAssignment))
router.put('/:id', authorizeAdminPermission('students.update'), asyncHandler(updateStudent))
router.delete('/:id', authorizeAdminPermission('students.delete'), asyncHandler(deleteStudent))

export default router
