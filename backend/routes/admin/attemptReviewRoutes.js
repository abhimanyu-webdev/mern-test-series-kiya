import { Router } from 'express'
import {
  getAttemptReview,
  gradeAttempt,
  listAttemptReviews,
  releaseAttemptResults,
} from '../../controllers/admin/attemptReviewController.js'
import asyncHandler from '../../middleware/asyncHandler.js'
import { authorizeAdminPermission } from '../../middleware/authorizeAdminPermission.js'
import protect from '../../middleware/authMiddleware.js'

const router = Router()

router.use(protect)
router.get('/', authorizeAdminPermission('attemptReviews.view'), asyncHandler(listAttemptReviews))
router.get('/:id', authorizeAdminPermission('attemptReviews.view'), asyncHandler(getAttemptReview))
router.patch('/:id/grade', authorizeAdminPermission('attemptReviews.grade'), asyncHandler(gradeAttempt))
router.post('/:id/release', authorizeAdminPermission('attemptReviews.release'), asyncHandler(releaseAttemptResults))

export default router
