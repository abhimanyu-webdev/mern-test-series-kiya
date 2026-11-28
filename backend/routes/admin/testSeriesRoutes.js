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
import { authorizeAdminPermission } from '../../middleware/authorizeAdminPermission.js'
import protect from '../../middleware/authMiddleware.js'

const router = Router()

router.use(protect)
router.get('/', authorizeAdminPermission('testSeries.view'), asyncHandler(listTestSeries))
router.get('/options', authorizeAdminPermission('testSeries.view'), asyncHandler(listTestSeriesOptions))
router.get('/set-number-preview', authorizeAdminPermission('testSeries.create'), asyncHandler(previewTestSeriesSetNumber))
router.post('/', authorizeAdminPermission('testSeries.create'), asyncHandler(createTestSeries))
router.get('/:id', authorizeAdminPermission('testSeries.view'), asyncHandler(getTestSeries))
router.put('/:id', authorizeAdminPermission('testSeries.update'), asyncHandler(updateTestSeries))
router.patch('/:id', authorizeAdminPermission('testSeries.update'), asyncHandler(updateTestSeries))
router.delete('/:id', authorizeAdminPermission('testSeries.delete'), asyncHandler(deleteTestSeries))

export default router
