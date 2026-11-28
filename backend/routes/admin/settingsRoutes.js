import { Router } from 'express'
import multer from 'multer'
import {
  getAllSettings,
  getSettingsSection,
  testSettingsEmail,
  updateSettingsSection,
  uploadSettingsAsset,
} from '../../controllers/admin/settingsController.js'
import asyncHandler from '../../middleware/asyncHandler.js'
import { authorizeAdminPermission } from '../../middleware/authorizeAdminPermission.js'
import protect from '../../middleware/authMiddleware.js'
import { createHttpError } from '../../utils/adminRequest.js'

const router = Router()
const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 1, fieldSize: 40 },
  fileFilter(_req, file, callback) {
    if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/x-icon', 'image/vnd.microsoft.icon'].includes(file.mimetype)) {
      callback(createHttpError(400, 'Upload a PNG, JPEG, WebP, or ICO image.'))
      return
    }
    callback(null, true)
  },
})

function parseSettingsImage(req, res, next) {
  imageUpload.single('file')(req, res, (error) => {
    if (!error) return next()
    if (error instanceof multer.MulterError) {
      error.statusCode = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400
      error.expose = true
    }
    return next(error)
  })
}

router.use(protect)
router.get('/', authorizeAdminPermission('settings.view'), asyncHandler(getAllSettings))
router.post('/email/test', authorizeAdminPermission('settings.update'), asyncHandler(testSettingsEmail))
router.post('/branding/upload', authorizeAdminPermission('settings.update'), parseSettingsImage, asyncHandler(uploadSettingsAsset))
router.get('/:section', authorizeAdminPermission('settings.view'), asyncHandler(getSettingsSection))
router.put('/:section', authorizeAdminPermission('settings.update'), asyncHandler(updateSettingsSection))

export default router
