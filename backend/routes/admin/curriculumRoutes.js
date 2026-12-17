import { Router } from 'express'
import {
  createCurriculum,
  deleteCurriculum,
  getCurriculum,
  listCurriculumOptions,
  listCurriculums,
  updateCurriculum,
} from '../../controllers/admin/curriculumController.js'
import asyncHandler from '../../middleware/asyncHandler.js'
import { authorizeAdminPermission, authorizeAdminPermissionAny } from '../../middleware/authorizeAdminPermission.js'
import protect from '../../middleware/authMiddleware.js'

const router = Router()

router.use(protect)
router.get('/', authorizeAdminPermission('curriculums.view'), asyncHandler(listCurriculums))
router.get('/options', authorizeAdminPermissionAny('curriculums.view', 'testLibrary.view'), asyncHandler(listCurriculumOptions))
router.post('/', authorizeAdminPermission('curriculums.create'), asyncHandler(createCurriculum))
router.get('/:id', authorizeAdminPermission('curriculums.view'), asyncHandler(getCurriculum))
router.put('/:id', authorizeAdminPermission('curriculums.update'), asyncHandler(updateCurriculum))
router.patch('/:id', authorizeAdminPermission('curriculums.update'), asyncHandler(updateCurriculum))
router.delete('/:id', authorizeAdminPermission('curriculums.delete'), asyncHandler(deleteCurriculum))

export default router
