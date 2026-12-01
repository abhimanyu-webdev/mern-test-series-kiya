import AdminRole from '../../models/AdminRole.js'
import User from '../../models/User.js'
import {
  assertValidObjectId,
  createHttpError,
} from '../../utils/adminRequest.js'
import {
  getAssignableAdminPermissions,
  adminPermissionGroups,
  adminPermissionKeys,
} from '../../utils/adminPermissions.js'

function getRoleInput(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createHttpError(400, 'Role details must be sent as an object.')
  }

  const input = {}
  if (Object.hasOwn(body, 'name')) {
    if (typeof body.name !== 'string' || !body.name.trim()) {
      throw createHttpError(400, 'Role name is required.')
    }
    input.name = body.name.trim()
    input.nameKey = input.name.toLocaleLowerCase('en')
  } else if (!partial) {
    throw createHttpError(400, 'Role name is required.')
  }

  if (Object.hasOwn(body, 'description')) {
    if (typeof body.description !== 'string') {
      throw createHttpError(400, 'Role description must be text.')
    }
    input.description = body.description.trim()
  }

  if (Object.hasOwn(body, 'permissions')) {
    if (!Array.isArray(body.permissions) || body.permissions.some((permission) => (
      typeof permission !== 'string' || !adminPermissionKeys.has(permission)
    ))) {
      throw createHttpError(400, 'Choose permissions from the available permission list.')
    }
    input.permissions = [...new Set(body.permissions)]
    for (const group of adminPermissionGroups) {
      const hasNonViewPermission = group.permissions.some(({ key }) => (
        key !== `${group.key}.view` && input.permissions.includes(key)
      ))
      if (hasNonViewPermission && !input.permissions.includes(`${group.key}.view`)) {
        throw createHttpError(400, `${group.label} permissions require View access.`)
      }
    }
  } else if (!partial) {
    input.permissions = []
  }

  if (Object.hasOwn(body, 'status')) {
    if (!['active', 'inactive'].includes(body.status)) {
      throw createHttpError(400, 'Role status must be active or inactive.')
    }
    input.status = body.status
  }

  if (Object.hasOwn(body, 'defaultForTeachers')) {
    if (typeof body.defaultForTeachers !== 'boolean') {
      throw createHttpError(400, 'Default teacher role must be enabled or disabled.')
    }
    input.defaultForTeachers = body.defaultForTeachers
  } else if (!partial) {
    input.defaultForTeachers = false
  }

  if (input.defaultForTeachers && (input.status || 'active') !== 'active') {
    throw createHttpError(400, 'The default teacher role must be active.')
  }

  if (partial && Object.keys(input).length === 0) {
    throw createHttpError(400, 'Provide at least one role field to update.')
  }
  return input
}

function handleDuplicateRole(error) {
  if (error.code !== 11000) throw error
  throw createHttpError(409, 'A role with this name already exists.')
}

export async function listAdminRoles(_req, res) {
  const [roles, assignmentCounts] = await Promise.all([
    AdminRole.find()
      .select('name description permissions status defaultForTeachers createdAt updatedAt')
      .sort({ name: 1 })
      .lean(),
    User.aggregate([
      { $match: { role: { $in: ['admin', 'tutor'] }, adminRole: { $ne: null } } },
      { $group: { _id: '$adminRole', count: { $sum: 1 } } },
    ]),
  ])
  const counts = new Map(assignmentCounts.map(({ _id, count }) => [_id.toString(), count]))
  return res.status(200).json({
    success: true,
    data: {
      roles: roles.map((role) => ({
        ...role,
        permissions: getAssignableAdminPermissions(role.permissions),
        assignedAccountCount: counts.get(role._id.toString()) || 0,
      })),
      permissionGroups: adminPermissionGroups,
    },
  })
}

export async function listAdminAccounts(_req, res) {
  const accounts = await User.find({ role: { $in: ['admin', 'tutor'] } })
    .select('name email role adminRole')
    .populate('adminRole', 'name status')
    .sort({ name: 1 })
    .lean()
  return res.status(200).json({ success: true, data: { accounts } })
}

export async function createAdminRole(req, res) {
  const input = getRoleInput(req.body)
  try {
    const role = await AdminRole.create(input)
    if (role.defaultForTeachers) {
      await AdminRole.updateMany(
        { _id: { $ne: role._id }, defaultForTeachers: true },
        { $set: { defaultForTeachers: false } },
      )
      await User.updateMany(
        { role: 'tutor', adminRole: null },
        { $set: { adminRole: role._id } },
      )
    }
    return res.status(201).json({
      success: true,
      message: 'Role created successfully.',
      data: { role },
    })
  } catch (error) {
    handleDuplicateRole(error)
    throw error
  }
}

export async function updateAdminRole(req, res) {
  assertValidObjectId(req.params.id, 'role')
  const input = getRoleInput(req.body, { partial: true })
  const currentRole = await AdminRole.findById(req.params.id)
  if (!currentRole) throw createHttpError(404, 'Role not found.')
  const nextStatus = input.status || currentRole.status
  const nextDefaultForTeachers = input.defaultForTeachers ?? currentRole.defaultForTeachers
  if (nextDefaultForTeachers && nextStatus !== 'active') {
    throw createHttpError(400, 'The default teacher role must be active.')
  }

  if (input.status === 'inactive' && currentRole.status !== 'inactive') {
    const assignedCount = await User.countDocuments({
      role: { $in: ['admin', 'tutor'] },
      adminRole: currentRole._id,
    })
    if (assignedCount > 0) {
      throw createHttpError(409, 'Reassign accounts before deactivating this role.')
    }
  }

  try {
    const role = await AdminRole.findByIdAndUpdate(req.params.id, input, {
      new: true,
      runValidators: true,
    })
      .select('name description permissions status defaultForTeachers createdAt updatedAt')
      .lean()
    if (role.defaultForTeachers) {
      await AdminRole.updateMany(
        { _id: { $ne: role._id }, defaultForTeachers: true },
        { $set: { defaultForTeachers: false } },
      )
      await User.updateMany(
        { role: 'tutor', adminRole: null },
        { $set: { adminRole: role._id } },
      )
    }
    return res.status(200).json({
      success: true,
      message: 'Role updated successfully.',
      data: { role },
    })
  } catch (error) {
    handleDuplicateRole(error)
    throw error
  }
}

export async function deleteAdminRole(req, res) {
  assertValidObjectId(req.params.id, 'role')
  const role = await AdminRole.findById(req.params.id)
  if (!role) throw createHttpError(404, 'Role not found.')

  const assignedCount = await User.countDocuments({
    role: { $in: ['admin', 'tutor'] },
    adminRole: role._id,
  })
  if (assignedCount > 0) {
    throw createHttpError(409, 'Reassign accounts before deleting this role.')
  }
  await role.deleteOne()
  return res.status(200).json({ success: true, message: 'Role deleted successfully.' })
}

export async function assignAdminRole(req, res) {
  assertValidObjectId(req.params.id, 'dashboard account')
  if (!Object.hasOwn(req.body || {}, 'adminRole')) {
    throw createHttpError(400, 'Choose a dashboard role or Super Admin access.')
  }
  if (req.params.id === req.userId.toString()) {
    throw createHttpError(409, 'You cannot change your own dashboard access.')
  }

  const account = await User.findOne({ _id: req.params.id, role: { $in: ['admin', 'tutor'] } })
  if (!account) throw createHttpError(404, 'Dashboard account not found.')

  if (req.body.adminRole === null || req.body.adminRole === '') {
    account.adminRole = null
  } else {
    assertValidObjectId(req.body.adminRole, 'role')
    const role = await AdminRole.findOne({ _id: req.body.adminRole, status: 'active' })
    if (!role) throw createHttpError(404, 'Active role not found.')
    account.adminRole = role._id
  }

  await account.save()
  await account.populate('adminRole', 'name status')
  return res.status(200).json({
    success: true,
    message: 'Dashboard access updated successfully.',
    data: {
      account: {
        _id: account._id,
        name: account.name,
        email: account.email,
        role: account.role,
        adminRole: account.adminRole,
      },
    },
  })
}
