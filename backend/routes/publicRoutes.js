import { Router } from 'express'
import { getPublicSettings } from '../controllers/admin/settingsController.js'
import { listPublicCatalog } from '../controllers/public/catalogController.js'
import asyncHandler from '../middleware/asyncHandler.js'

const router = Router()

router.get('/settings', asyncHandler(getPublicSettings))
router.get('/catalog', asyncHandler(listPublicCatalog))

export default router
