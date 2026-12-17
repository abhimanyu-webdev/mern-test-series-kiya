import { Router } from 'express'
import {
  createCountry,
  deleteCountry,
  getCountry,
  listCountries,
  listCountryOptions,
  updateCountry,
} from '../../controllers/admin/countryController.js'
import asyncHandler from '../../middleware/asyncHandler.js'
import { authorizeAdminPermission, authorizeAdminPermissionAny } from '../../middleware/authorizeAdminPermission.js'
import protect from '../../middleware/authMiddleware.js'

const router = Router()

router.use(protect)
router.get('/', authorizeAdminPermission('countries.view'), asyncHandler(listCountries))
router.get('/options', authorizeAdminPermissionAny('countries.view', 'testLibrary.view'), asyncHandler(listCountryOptions))
router.post('/', authorizeAdminPermission('countries.create'), asyncHandler(createCountry))
router.get('/:id', authorizeAdminPermission('countries.view'), asyncHandler(getCountry))
router.put('/:id', authorizeAdminPermission('countries.update'), asyncHandler(updateCountry))
router.patch('/:id', authorizeAdminPermission('countries.update'), asyncHandler(updateCountry))
router.delete('/:id', authorizeAdminPermission('countries.delete'), asyncHandler(deleteCountry))

export default router
