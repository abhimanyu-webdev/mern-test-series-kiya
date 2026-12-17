import { Router } from 'express'
import {
  createSubject,
  deleteSubject,
  getSubject,
  listSubjectCurriculumOptions,
  listSubjectOptions,
  listSubjects,
  updateSubject,
} from '../../controllers/admin/subjectController.js'
import asyncHandler from '../../middleware/asyncHandler.js'
import { authorizeAdminPermission, authorizeAdminPermissionAny } from '../../middleware/authorizeAdminPermission.js'
import protect from '../../middleware/authMiddleware.js'

const router = Router()

router.use(protect)
router.get('/', authorizeAdminPermission('subjects.view'), asyncHandler(listSubjects))
router.get('/options', authorizeAdminPermissionAny('subjects.view', 'testLibrary.view'), asyncHandler(listSubjectOptions))
router.get('/curriculum-options', authorizeAdminPermission('subjects.view'), asyncHandler(listSubjectCurriculumOptions))
router.post('/', authorizeAdminPermission('subjects.create'), asyncHandler(createSubject))
router.get('/:id', authorizeAdminPermission('subjects.view'), asyncHandler(getSubject))
router.put('/:id', authorizeAdminPermission('subjects.update'), asyncHandler(updateSubject))
router.patch('/:id', authorizeAdminPermission('subjects.update'), asyncHandler(updateSubject))
router.delete('/:id', authorizeAdminPermission('subjects.delete'), asyncHandler(deleteSubject))

export default router
