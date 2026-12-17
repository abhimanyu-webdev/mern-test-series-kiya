import User from '../models/User.js'
import { resolveAdminAccess } from '../services/adminAccess.js'

function respondForbidden(res) {
  return res.status(403).json({ message: 'You do not have permission to access this resource.' })
}

export function authorizeAdminPermission(permission) {
  return async function adminPermissionGuard(req, res, next) {
    try {
      const user = await User.findById(req.userId).select('role adminRole')
      if (!user) {
        return res.status(401).json({ message: 'Account not found. Please sign in again.' })
      }
      if (!['admin', 'tutor'].includes(user.role)) return respondForbidden(res)

      const access = await resolveAdminAccess(user)
      req.adminAccess = { ...access, accountRole: user.role }
      if (access.isSuperAdmin || access.permissions.includes(permission)) return next()
      return respondForbidden(res)
    } catch (error) {
      return next(error)
    }
  }
}

export function authorizeAdminPermissionAny(...permissions) {
  return async function adminPermissionAnyGuard(req, res, next) {
    try {
      const user = await User.findById(req.userId).select('role adminRole')
      if (!user) return res.status(401).json({ message: 'Account not found. Please sign in again.' })
      if (!['admin', 'tutor'].includes(user.role)) return respondForbidden(res)

      const access = await resolveAdminAccess(user)
      req.adminAccess = { ...access, accountRole: user.role }
      if (access.isSuperAdmin || permissions.some((permission) => access.permissions.includes(permission))) return next()
      return respondForbidden(res)
    } catch (error) {
      return next(error)
    }
  }
}

export async function requireSuperAdmin(req, res, next) {
  try {
    const user = await User.findById(req.userId).select('role adminRole')
    if (!user) {
      return res.status(401).json({ message: 'Account not found. Please sign in again.' })
    }
    if (user.role !== 'admin') return respondForbidden(res)

    const access = await resolveAdminAccess(user)
    req.adminAccess = access
    if (!access.isSuperAdmin) return respondForbidden(res)
    return next()
  } catch (error) {
    return next(error)
  }
}
