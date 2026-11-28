import { Router } from 'express'
import {
  createProvisionedUser,
  deleteProvisionedUser,
  getUserCreationOptions,
  listProvisionedUsers,
  updateProvisionedUser,
} from '../../controllers/admin/userProvisioningController.js'
import asyncHandler from '../../middleware/asyncHandler.js'
import { requireSuperAdmin } from '../../middleware/authorizeAdminPermission.js'
import protect from '../../middleware/authMiddleware.js'

const router = Router()

router.use(protect, requireSuperAdmin)
router.get('/options', asyncHandler(getUserCreationOptions))
router.get('/', asyncHandler(listProvisionedUsers))
router.post('/', asyncHandler(createProvisionedUser))
router.put('/:id', asyncHandler(updateProvisionedUser))
router.delete('/:id', asyncHandler(deleteProvisionedUser))

export default router
