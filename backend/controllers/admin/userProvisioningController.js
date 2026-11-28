import bcrypt from 'bcryptjs'
import AdminRole from '../../models/AdminRole.js'
import User from '../../models/User.js'
import {
  assertNoDependentRecords,
  assertValidObjectId,
  createHttpError,
  escapeRegex,
  parsePositiveInteger,
} from '../../utils/adminRequest.js'
import { adminPermissionGroups } from '../../utils/adminPermissions.js'
import { createProvisionedAccount, normalizeEmail } from './userAccountController.js'

export async function getUserCreationOptions(req, res) {
  const adminRoles = await AdminRole.find({ status: 'active' })
    .select('name permissions')
    .sort({ name: 1 })
    .lean()

  return res.status(200).json({
    success: true,
    data: {
      adminRoles,
      permissionGroups: adminPermissionGroups,
    },
  })
}

export async function listProvisionedUsers(req, res) {
  const search = req.query.search ?? ''
  if (typeof search !== 'string' || search.length > 100) {
    throw createHttpError(400, 'User search must be 100 characters or fewer.')
  }

  const page = parsePositiveInteger(req.query.page, 1, 1_000_000)
  const limit = parsePositiveInteger(req.query.limit, 10, 100)
  const filter = { role: 'admin', adminRole: { $ne: null } }
  const cleanSearch = search.trim()
  if (cleanSearch) {
    const pattern = new RegExp(escapeRegex(cleanSearch), 'i')
    filter.$or = [{ name: pattern }, { email: pattern }]
  }

  const [total, users] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter)
      .select('name email emailVerified createdAt adminRole')
      .populate('adminRole', 'name permissions')
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ])

  return res.status(200).json({
    success: true,
    data: { users },
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  })
}

export async function createProvisionedUser(req, res) {
  const adminRoleId = req.body?.adminRole
  if (!adminRoleId) {
    throw createHttpError(400, 'Choose an active administrator role.')
  }
  assertValidObjectId(adminRoleId, 'administrator role')
  const adminRole = await AdminRole.findOne({ _id: adminRoleId, status: 'active' })
  if (!adminRole) throw createHttpError(400, 'Choose an active administrator role.')

  const account = await createProvisionedAccount({
    body: req.body,
    role: 'admin',
    singular: 'administrator',
    adminRole: adminRole._id,
    createdBy: req.userId,
  })

  return res.status(201).json({
    success: true,
    message: 'Administrator account created without email OTP.',
    data: {
      user: {
        id: account._id,
        name: account.name,
        email: account.email,
        role: 'admin',
        adminRole: { _id: adminRole._id, name: adminRole.name },
      },
    },
  })
}

export async function updateProvisionedUser(req, res) {
  assertValidObjectId(req.params.id, 'user')
  const { name, password } = req.body ?? {}
  const email = normalizeEmail(req.body?.email)
  const adminRoleId = req.body?.adminRole

  if (typeof name !== 'string' || !name.trim() || !email || !adminRoleId) {
    throw createHttpError(400, "Enter the user's name, a valid email address, and an administrator role.")
  }
  if (name.trim().length > 80) {
    throw createHttpError(400, 'User name must be 80 characters or fewer.')
  }

  assertValidObjectId(adminRoleId, 'administrator role')
  const [account, adminRole] = await Promise.all([
    User.findOne({ _id: req.params.id, role: 'admin', adminRole: { $ne: null } }),
    AdminRole.findOne({ _id: adminRoleId, status: 'active' }),
  ])
  if (!account) throw createHttpError(404, 'User not found.')
  if (!adminRole) throw createHttpError(400, 'Choose an active administrator role.')
  if (await User.exists({ email, _id: { $ne: account._id } })) {
    throw createHttpError(409, 'An account with this email already exists.')
  }

  if (password !== undefined && password !== '') {
    if (typeof password !== 'string') {
      throw createHttpError(400, 'Password must be text.')
    }
    const passwordBytes = Buffer.byteLength(password, 'utf8')
    if (password.length < 8 || passwordBytes > 72) {
      throw createHttpError(400, 'Password must be at least 8 characters and no more than 72 bytes.')
    }
    account.password = await bcrypt.hash(password, 12)
  }

  account.name = name.trim()
  account.email = email
  account.adminRole = adminRole._id
  try {
    await account.save()
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.email) {
      throw createHttpError(409, 'An account with this email already exists.')
    }
    throw error
  }
  await account.populate('adminRole', 'name permissions')

  return res.status(200).json({
    success: true,
    message: 'User updated successfully.',
    data: {
      user: {
        _id: account._id,
        name: account.name,
        email: account.email,
        emailVerified: account.emailVerified,
        createdAt: account.createdAt,
        adminRole: account.adminRole,
      },
    },
  })
}

export async function deleteProvisionedUser(req, res) {
  assertValidObjectId(req.params.id, 'user')
  if (req.params.id === req.userId.toString()) {
    throw createHttpError(409, 'You cannot delete your own administrator account.')
  }

  const account = await User.findOne({ _id: req.params.id, role: 'admin', adminRole: { $ne: null } })
  if (!account) throw createHttpError(404, 'User not found.')

  await assertNoDependentRecords(User, account._id)
  await account.deleteOne()
  return res.status(200).json({
    success: true,
    message: 'User deleted successfully.',
  })
}
