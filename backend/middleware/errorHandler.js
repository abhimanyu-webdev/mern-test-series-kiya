function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: 'API route not found.',
  })
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error)

  if (error.code === 11000) {
    const field = Object.keys(error.keyPattern || {})[0]
    const duplicateMessages = {
      email: 'An account with this email already exists.',
      countryCode: 'A country with this country code already exists.',
      nameKey: 'A country with this name already exists.',
    }
    return res.status(409).json({
      success: false,
      message: duplicateMessages[field] || 'A record with the provided details already exists.',
    })
  }

  if (error.name === 'ValidationError') {
    const details = Object.fromEntries(
      Object.entries(error.errors).map(([field, issue]) => [field, issue.message]),
    )
    return res.status(400).json({
      success: false,
      message: 'Please check the provided details and try again.',
      details,
    })
  }

  if (error.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: 'Invalid data.',
      details: { [error.path]: 'Invalid value.' },
    })
  }

  const statusCode = Number.isInteger(error.statusCode) ? error.statusCode : 500
  if (statusCode >= 500) {
    console.error('Unhandled API error:', error)
  }

  return res.status(statusCode).json({
    success: false,
    message: statusCode >= 500 && error.expose !== true ? 'An unexpected server error occurred.' : error.message,
  })
}

export { errorHandler, notFoundHandler }
