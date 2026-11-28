import User from '../models/User.js'

function authorizeRole(...allowedRoles) {
  return async function roleGuard(req, res, next) {
    const user = await User.findById(req.userId).select('role')
    if (!user) {
      return res.status(401).json({ message: 'Account not found. Please sign in again.' })
    }

    if (!allowedRoles.includes(user.role)) {
      return res.status(403).json({ message: 'You do not have permission to access this resource.' })
    }

    return next()
  }
}

export default authorizeRole
