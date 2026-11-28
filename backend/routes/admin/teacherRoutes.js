import { Router } from 'express'
import {
  createTeacher,
  deleteTeacher,
  listTeachers,
  updateTeacher,
} from '../../controllers/admin/teacherController.js'
import asyncHandler from '../../middleware/asyncHandler.js'
import { authorizeAdminPermission } from '../../middleware/authorizeAdminPermission.js'
import protect from '../../middleware/authMiddleware.js'

const router = Router()

router.use(protect)
router.get('/', authorizeAdminPermission('teachers.view'), asyncHandler(listTeachers))
router.post('/', authorizeAdminPermission('teachers.create'), asyncHandler(createTeacher))
router.put('/:id', authorizeAdminPermission('teachers.update'), asyncHandler(updateTeacher))
router.delete('/:id', authorizeAdminPermission('teachers.delete'), asyncHandler(deleteTeacher))

export default router
