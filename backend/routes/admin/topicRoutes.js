import { Router } from 'express'
import {
  createTopic,
  deleteTopic,
  getTopic,
  listTopicOptions,
  listTopics,
  updateTopic,
} from '../../controllers/admin/topicController.js'
import asyncHandler from '../../middleware/asyncHandler.js'
import { authorizeAdminPermission, authorizeAdminPermissionAny } from '../../middleware/authorizeAdminPermission.js'
import protect from '../../middleware/authMiddleware.js'

const router = Router()

router.use(protect)
router.get('/', authorizeAdminPermission('topics.view'), asyncHandler(listTopics))
router.get('/options', authorizeAdminPermissionAny('topics.view', 'testLibrary.view'), asyncHandler(listTopicOptions))
router.post('/', authorizeAdminPermission('topics.create'), asyncHandler(createTopic))
router.get('/:id', authorizeAdminPermission('topics.view'), asyncHandler(getTopic))
router.put('/:id', authorizeAdminPermission('topics.update'), asyncHandler(updateTopic))
router.patch('/:id', authorizeAdminPermission('topics.update'), asyncHandler(updateTopic))
router.delete('/:id', authorizeAdminPermission('topics.delete'), asyncHandler(deleteTopic))

export default router
