import { Router } from 'express'
import { getOverview } from '../../controllers/admin/dashboardController.js'
import asyncHandler from '../../middleware/asyncHandler.js'
import { authorizeAdminPermission } from '../../middleware/authorizeAdminPermission.js'
import protect from '../../middleware/authMiddleware.js'

const router = Router()

router.get('/overview', protect, authorizeAdminPermission('dashboard.view'), asyncHandler(getOverview))

export default router
