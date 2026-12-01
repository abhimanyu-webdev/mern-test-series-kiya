import AdminRole from '../models/AdminRole.js'
import {
  getAllAdminPermissionKeys,
  getAssignableAdminPermissions,
} from '../utils/adminPermissions.js'

export async function resolveAdminAccess(user) {
  if (!user || !['admin', 'tutor'].includes(user.role)) {
    return { isSuperAdmin: false, adminRole: null, permissions: [] }
  }

  if (!user.adminRole) {
    return user.role === 'admin'
      ? { isSuperAdmin: true, adminRole: null, permissions: getAllAdminPermissionKeys() }
      : { isSuperAdmin: false, adminRole: null, permissions: [] }
  }

  const role = await AdminRole.findById(user.adminRole).select('name status permissions').lean()
  if (!role || role.status !== 'active') {
    return {
      isSuperAdmin: false,
      adminRole: role ? { id: role._id.toString(), name: role.name, status: role.status } : null,
      permissions: [],
    }
  }

  return {
    isSuperAdmin: false,
    adminRole: { id: role._id.toString(), name: role.name, status: role.status },
    permissions: getAssignableAdminPermissions(role.permissions),
  }
}
