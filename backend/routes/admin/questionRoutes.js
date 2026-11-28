import { Router } from 'express'
import {
  createQuestion,
  deleteQuestion,
  deleteQuestions,
  duplicateQuestion,
  getQuestion,
  listQuestions,
  updateQuestion,
} from '../../controllers/admin/questionController.js'
import asyncHandler from '../../middleware/asyncHandler.js'
import { authorizeAdminPermission } from '../../middleware/authorizeAdminPermission.js'
import protect from '../../middleware/authMiddleware.js'
import parseQuestionImages from '../../middleware/questionImageUpload.js'

const router = Router()

router.use(protect)
router.get('/', authorizeAdminPermission('questions.view'), asyncHandler(listQuestions))
router.post('/', authorizeAdminPermission('questions.create'), parseQuestionImages, asyncHandler(createQuestion))
router.delete('/bulk', authorizeAdminPermission('questions.delete'), asyncHandler(deleteQuestions))
router.post('/:id/duplicate', authorizeAdminPermission('questions.create'), asyncHandler(duplicateQuestion))
router.get('/:id', authorizeAdminPermission('questions.view'), asyncHandler(getQuestion))
router.put('/:id', authorizeAdminPermission('questions.update'), parseQuestionImages, asyncHandler(updateQuestion))
router.patch('/:id', authorizeAdminPermission('questions.update'), parseQuestionImages, asyncHandler(updateQuestion))
router.delete('/:id', authorizeAdminPermission('questions.delete'), asyncHandler(deleteQuestion))

export default router
