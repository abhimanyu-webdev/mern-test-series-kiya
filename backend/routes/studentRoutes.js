import { Router } from 'express'
import {
  getAvailableTestSeries,
  getStudentAttempt,
  listAvailableTestSeries,
  listStudentAttempts,
  advanceStudentQuestion,
  saveStudentAnswer,
  startTestAttempt,
  submitStudentAttempt,
} from '../controllers/student/testController.js'
import asyncHandler from '../middleware/asyncHandler.js'
import authorizeRole from '../middleware/authorizeRole.js'
import protect from '../middleware/authMiddleware.js'
import { requireWebsiteActive } from '../middleware/websiteAvailability.js'
import { getStudentWallet } from '../controllers/student/walletController.js'

const router = Router()

router.use(protect, authorizeRole('student'), requireWebsiteActive)
router.get('/wallet', asyncHandler(getStudentWallet))
router.get('/test-series', asyncHandler(listAvailableTestSeries))
router.get('/test-series/:id', asyncHandler(getAvailableTestSeries))
router.post('/test-series/:id/attempts', asyncHandler(startTestAttempt))
router.get('/attempts', asyncHandler(listStudentAttempts))
router.get('/attempts/:id', asyncHandler(getStudentAttempt))
router.post('/attempts/:id/advance', asyncHandler(advanceStudentQuestion))
router.patch('/attempts/:id/answers', asyncHandler(saveStudentAnswer))
router.post('/attempts/:id/submit', asyncHandler(submitStudentAttempt))

export default router
