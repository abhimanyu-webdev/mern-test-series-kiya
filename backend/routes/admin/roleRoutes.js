import { Router } from 'express'
import {
  assignAdminRole,
  createAdminRole,
  deleteAdminRole,
  listAdminAccounts,
  listAdminRoles,
  updateAdminRole,
} from '../../controllers/admin/roleController.js'
import asyncHandler from '../../middleware/asyncHandler.js'
import { requireSuperAdmin } from '../../middleware/authorizeAdminPermission.js'
import protect from '../../middleware/authMiddleware.js'

const router = Router()

router.use(protect, requireSuperAdmin)
router.get('/', asyncHandler(listAdminRoles))
router.get('/accounts', asyncHandler(listAdminAccounts))
router.post('/', asyncHandler(createAdminRole))
router.patch('/accounts/:id', asyncHandler(assignAdminRole))
router.put('/:id', asyncHandler(updateAdminRole))
router.delete('/:id', asyncHandler(deleteAdminRole))

export default router
