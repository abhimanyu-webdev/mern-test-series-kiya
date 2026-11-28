import mongoose from 'mongoose'

function validateStudentId(req, res, next) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid student ID.',
    })
  }

  return next()
}

export default validateStudentId
