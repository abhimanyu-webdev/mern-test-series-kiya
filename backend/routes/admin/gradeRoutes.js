import { Router } from 'express'
import {
  createGrade,
  deleteGrade,
  getGrade,
  listGrades,
  listGradeOptions,
  updateGrade,
} from '../../controllers/admin/gradeController.js'
import asyncHandler from '../../middleware/asyncHandler.js'
import { authorizeAdminPermission, authorizeAdminPermissionAny } from '../../middleware/authorizeAdminPermission.js'
import protect from '../../middleware/authMiddleware.js'

const router = Router()

router.use(protect)
router.get('/', authorizeAdminPermission('grades.view'), asyncHandler(listGrades))
router.get('/options', authorizeAdminPermissionAny('grades.view', 'testLibrary.view'), asyncHandler(listGradeOptions))
router.post('/', authorizeAdminPermission('grades.create'), asyncHandler(createGrade))
router.get('/:id', authorizeAdminPermission('grades.view'), asyncHandler(getGrade))
router.put('/:id', authorizeAdminPermission('grades.update'), asyncHandler(updateGrade))
router.patch('/:id', authorizeAdminPermission('grades.update'), asyncHandler(updateGrade))
router.delete('/:id', authorizeAdminPermission('grades.delete'), asyncHandler(deleteGrade))

export default router
