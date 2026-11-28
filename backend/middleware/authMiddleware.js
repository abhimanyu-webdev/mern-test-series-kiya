import jwt from 'jsonwebtoken'

function protect(req, res, next) {
  const token = req.cookies?.token
  if (!token) {
    return res.status(401).json({ message: 'Please sign in to continue.' })
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    req.userId = decoded.id
    return next()
  } catch {
    return res.status(401).json({ message: 'Your session has expired. Please sign in again.' })
  }
}

export default protect
