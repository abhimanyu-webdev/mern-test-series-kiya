import { Router } from 'express'
import {
  getMe,
  login,
  logout,
  register,
  sendOtp,
} from '../controllers/authController.js'
import asyncHandler from '../middleware/asyncHandler.js'
import protect from '../middleware/authMiddleware.js'
import { requireWebsiteActive } from '../middleware/websiteAvailability.js'

const router = Router()

router.post('/register', requireWebsiteActive, asyncHandler(register))
router.post('/login', asyncHandler(login))
router.post('/send-otp', requireWebsiteActive, asyncHandler(sendOtp))
router.post('/logout', logout)
router.get('/me', protect, asyncHandler(getMe))

export default router
