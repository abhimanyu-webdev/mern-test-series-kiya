import { Router } from 'express'
import {
  createTestSeries,
  deleteTestSeries,
  getTestSeries,
  listTestSeries,
  listTestSeriesOptions,
  previewTestSeriesSetNumber,
  updateTestSeries,
} from '../../controllers/admin/testSeriesController.js'
import asyncHandler from '../../middleware/asyncHandler.js'
import { authorizeAdminPermission, authorizeAdminPermissionAny } from '../../middleware/authorizeAdminPermission.js'
import protect from '../../middleware/authMiddleware.js'
import {
  advanceStudentQuestion,
  getStudentAttempt,
  saveStudentAnswer,
  startTestAttempt,
  submitStudentAttempt,
} from '../../controllers/student/testController.js'

const router = Router()

router.use(protect)
router.get('/', authorizeAdminPermissionAny('testSeries.view', 'testLibrary.view', 'questions.view'), asyncHandler(listTestSeries))
router.get('/options', authorizeAdminPermission('testSeries.view'), asyncHandler(listTestSeriesOptions))
router.get('/set-number-preview', authorizeAdminPermission('testSeries.create'), asyncHandler(previewTestSeriesSetNumber))
router.post('/', authorizeAdminPermission('testSeries.create'), asyncHandler(createTestSeries))
router.get('/:id', authorizeAdminPermission('testSeries.view'), asyncHandler(getTestSeries))
router.post('/:id/attempts', authorizeAdminPermission('testLibrary.takeTest'), asyncHandler(startTestAttempt))
router.get('/attempts/:id', authorizeAdminPermission('testLibrary.takeTest'), asyncHandler(getStudentAttempt))
router.patch('/attempts/:id/answers', authorizeAdminPermission('testLibrary.takeTest'), asyncHandler(saveStudentAnswer))
router.post('/attempts/:id/advance', authorizeAdminPermission('testLibrary.takeTest'), asyncHandler(advanceStudentQuestion))
router.post('/attempts/:id/submit', authorizeAdminPermission('testLibrary.takeTest'), asyncHandler(submitStudentAttempt))
router.put('/:id', authorizeAdminPermission('testSeries.update'), asyncHandler(updateTestSeries))
router.patch('/:id', authorizeAdminPermission('testSeries.update'), asyncHandler(updateTestSeries))
router.delete('/:id', authorizeAdminPermission('testSeries.delete'), asyncHandler(deleteTestSeries))

export default router
