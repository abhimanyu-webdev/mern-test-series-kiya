import bcrypt from 'bcryptjs'
import User from '../../models/User.js'
import {
  assertNoDependentRecords,
  assertValidObjectId,
  createHttpError,
  escapeRegex,
  parsePositiveInteger,
} from '../../utils/adminRequest.js'
import { grantStudentWelcomeTokens, studentStarterTokenCount } from '../../services/studentWallet.js'

export function normalizeEmail(value) {
  if (typeof value !== 'string') return null
  const email = value.trim().toLowerCase()
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null
}

export async function createProvisionedAccount({ body, role, singular, adminRole = null, createdBy }) {
  const { name, password } = body ?? {}
  const email = normalizeEmail(body?.email)
  const capitalized = singular[0].toUpperCase() + singular.slice(1)

  if (typeof name !== 'string' || !name.trim() || !email || typeof password !== 'string') {
    throw createHttpError(400, `Enter the ${singular} name, a valid email address, and a password.`)
  }

  const cleanName = name.trim()
  if (cleanName.length > 80) {
    throw createHttpError(400, `${capitalized} name must be 80 characters or fewer.`)
  }

  const passwordBytes = Buffer.byteLength(password, 'utf8')
  if (password.length < 8 || passwordBytes > 72) {
    throw createHttpError(400, 'Password must be at least 8 characters and no more than 72 bytes.')
  }

  if (await User.exists({ email })) {
    throw createHttpError(409, 'An account with this email already exists.')
  }

  try {
    const account = await User.create({
      name: cleanName,
      email,
      password: await bcrypt.hash(password, 12),
      role,
      adminRole,
      createdBy,
      starterTokensPending: role === 'student',
      emailVerified: true,
    })
    if (role === 'student') await grantStudentWelcomeTokens(account._id)
    return account
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.email) {
      throw createHttpError(409, 'An account with this email already exists.')
    }
    throw error
  }
}

export function createAdminAccountController({ role, singular, resolveAdminRole }) {
  const capitalized = singular[0].toUpperCase() + singular.slice(1)
  const plural = `${singular}s`

  async function list(req, res) {
    const search = req.query.search ?? ''
    if (typeof search !== 'string' || search.length > 100) {
      throw createHttpError(400, `${capitalized} search must be 100 characters or fewer.`)
    }

    const page = parsePositiveInteger(req.query.page, 1, 1_000_000)
    const limit = parsePositiveInteger(req.query.limit, 10, 100)
    const filter = { role }
    const cleanSearch = search.trim()
    if (cleanSearch) {
      const pattern = new RegExp(escapeRegex(cleanSearch), 'i')
      filter.$or = [{ name: pattern }, { email: pattern }]
    }

    const [total, accounts] = await Promise.all([
      User.countDocuments(filter),
      User.find(filter)
        .select('name email emailVerified createdAt')
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ])

    return res.status(200).json({
      success: true,
      data: { [plural]: accounts },
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  }

  async function create(req, res) {
    const adminRole = resolveAdminRole ? await resolveAdminRole(req) : null
    const account = await createProvisionedAccount({
      body: req.body,
      role,
      singular,
      adminRole,
      createdBy: req.userId,
    })

    return res.status(201).json({
      success: true,
      message: role === 'student'
        ? `Student account created without email OTP. ${studentStarterTokenCount} starter tokens were granted.`
        : `${capitalized} account created. No email OTP was required.`,
      data: {
        [singular]: {
          id: account._id,
          name: account.name,
          email: account.email,
          role: account.role,
        },
      },
    })
  }

  async function update(req, res) {
    assertValidObjectId(req.params.id, singular)
    const { name, password } = req.body ?? {}
    const email = normalizeEmail(req.body?.email)

    if (typeof name !== 'string' || !name.trim() || !email) {
      throw createHttpError(400, `Enter the ${singular} name and a valid email address.`)
    }

    const cleanName = name.trim()
    if (cleanName.length > 80) {
      throw createHttpError(400, `${capitalized} name must be 80 characters or fewer.`)
    }

    const account = await User.findOne({ _id: req.params.id, role })
    if (!account) throw createHttpError(404, `${capitalized} account not found.`)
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

    account.name = cleanName
    account.email = email
    try {
      await account.save()
    } catch (error) {
      if (error.code === 11000 && error.keyPattern?.email) {
        throw createHttpError(409, 'An account with this email already exists.')
      }
      throw error
    }

    return res.status(200).json({
      success: true,
      message: `${capitalized} account updated successfully.`,
      data: {
        [singular]: {
          id: account._id,
          name: account.name,
          email: account.email,
          emailVerified: account.emailVerified,
          createdAt: account.createdAt,
        },
      },
    })
  }

  async function remove(req, res) {
    assertValidObjectId(req.params.id, singular)
    const account = await User.findOne({ _id: req.params.id, role })
    if (!account) throw createHttpError(404, `${capitalized} account not found.`)

    await assertNoDependentRecords(User, account._id)
    await account.deleteOne()
    return res.status(200).json({
      success: true,
      message: `${capitalized} account deleted successfully.`,
    })
  }

  return { list, create, update, remove }
}
