import multer from 'multer'
import { createHttpError } from '../utils/adminRequest.js'

const questionImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 11, fields: 1, parts: 12, fieldSize: 200 * 1024 },
  fileFilter(_req, file, callback) {
    if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.mimetype)) {
      callback(createHttpError(400, 'Upload a JPG, JPEG, PNG, or WebP image.'))
      return
    }
    callback(null, true)
  },
})

export default function parseQuestionImages(req, res, next) {
  questionImageUpload.any()(req, res, (error) => {
    if (!error) return next()
    if (error instanceof multer.MulterError) {
      error.statusCode = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400
      error.expose = true
    }
    return next(error)
  })
}
