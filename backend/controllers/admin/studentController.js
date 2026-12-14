import { createAdminAccountController } from './userAccountController.js'
import StudentTestAssignment from '../../models/StudentTestAssignment.js'
import StudentWallet from '../../models/StudentWallet.js'
import User from '../../models/User.js'
import Country from '../../models/Country.js'
import Grade from '../../models/Grade.js'
import Curriculum from '../../models/Curriculum.js'
import Subject from '../../models/Subject.js'
import TestTopic from '../../models/TestTopic.js'
import { createProvisionedAccount, normalizeEmail } from './userAccountController.js'
import bcrypt from 'bcryptjs'
import { studentStarterTokenCount } from '../../services/studentWallet.js'
import {
  assertNoDependentRecords,
  assertValidObjectId,
  createHttpError,
  escapeRegex,
  parsePositiveInteger,
} from '../../utils/adminRequest.js'
const controller = createAdminAccountController({ role: 'student', singular: 'student' })

const studentProfileFields = ['teacher', 'coordinator', 'country', 'grade', 'curriculum', 'subject', 'topic']

async function getStudentProfileInput(body, preserveMissing = false) {
  const input = {}
  for (const field of studentProfileFields) {
    const value = body?.[field]
    if (preserveMissing && (value === undefined || value === null)) continue
    if (value === undefined || value === null || value === '') {
      input[field] = null
      continue
    }
    assertValidObjectId(value, field)
    input[field] = value
  }

  if (body?.parentMobile !== undefined) {
    if (typeof body.parentMobile !== 'string') {
      throw createHttpError(400, 'Parent mobile number must be text.')
    }
    const mobile = body.parentMobile.trim()
    if (mobile && !/^[+]?[0-9][0-9 -]{7,18}[0-9]$/.test(mobile)) {
      throw createHttpError(400, 'Enter a valid parent mobile number.')
    }
    input.parentMobile = mobile
  }
  return input
}

async function validateStudentProfile(input) {
  const models = {
    teacher: [User, 'Teacher'],
    coordinator: [User, 'Coordinator'],
    country: [Country, 'Country'],
    grade: [Grade, 'Grade'],
    curriculum: [Curriculum, 'Curriculum'],
    subject: [Subject, 'Subject'],
    topic: [TestTopic, 'Test topic'],
  }
  for (const [field, id] of Object.entries(input)) {
    if (field === 'parentMobile' || !id) continue
    const [Model, label] = models[field]
    if (field === 'teacher' && !await Model.exists({ _id: id, role: 'tutor' })) {
      throw createHttpError(400, 'Selected teacher was not found.')
    }
    if (field === 'coordinator') {
      const coordinator = await Model.findOne({ _id: id, role: 'admin' }).populate('adminRole', 'name').lean()
      if (!coordinator) throw createHttpError(400, 'Selected coordinator was not found.')
      const roleName = String(coordinator.adminRole?.name || '').trim().toLowerCase()
      if (!['coordinator', 'manager'].includes(roleName)) throw createHttpError(400, 'Selected coordinator was not found.')
    } else if (field !== 'teacher' && !await Model.exists({ _id: id })) {
      throw createHttpError(400, `Selected ${label.toLowerCase()} was not found.`)
    }
  }
}

export async function listStudents(req, res) {
  const search = req.query.search ?? ''
  if (typeof search !== 'string' || search.length > 100) {
    throw createHttpError(400, 'Student search must be 100 characters or fewer.')
  }

  const page = parsePositiveInteger(req.query.page, 1, 1_000_000)
  const limit = parsePositiveInteger(req.query.limit, 10, 100)
  const filter = { role: 'student' }
  if (search.trim()) {
    const pattern = new RegExp(escapeRegex(search.trim()), 'i')
    filter.$or = [{ name: pattern }, { email: pattern }]
  }

  const [total, students] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter)
      .select('name email emailVerified createdAt parentMobile teacher coordinator country grade curriculum subject topic')
      .populate('teacher', 'name email')
      .populate({
        path: 'coordinator',
        select: 'name email adminRole',
        populate: { path: 'adminRole', select: 'name' },
      })
      .populate('country', 'name countryCode')
      .populate('grade', 'name sortOrder')
      .populate('curriculum', 'name sortOrder')
      .populate('subject', 'name sortOrder')
      .populate('topic', 'name code')
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ])
  const wallets = students.length
    ? await StudentWallet.find({ student: { $in: students.map((student) => student._id) } })
      .select('student balance')
      .lean()
    : []
  const balanceByStudent = new Map(wallets.map((wallet) => [wallet.student.toString(), wallet.balance]))

  return res.status(200).json({
    success: true,
    data: {
      students: students.map((student) => ({
        ...student,
        tokenBalance: balanceByStudent.get(student._id.toString()) || 0,
      })),
    },
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  })
}

export async function getStudentCreationOptions(req, res) {
  const [countries, grades, curriculums, subjects, topics, teachers, coordinators] = await Promise.all([
    Country.find({ status: 'active' }).select('name countryCode').sort({ name: 1 }).lean(),
    Grade.find({ status: 'active' }).select('name sortOrder country').populate('country', 'name').sort({ sortOrder: 1, name: 1 }).lean(),
    Curriculum.find({ status: 'active' }).select('name sortOrder grade').populate('grade', 'name').sort({ sortOrder: 1, name: 1 }).lean(),
    Subject.find({ status: 'active' }).select('name sortOrder curriculum').populate('curriculum', 'name').sort({ sortOrder: 1, name: 1 }).lean(),
    TestTopic.find({ status: 'active' }).select('name code subject').populate('subject', 'name').sort({ sortOrder: 1, name: 1 }).lean(),
    User.find({ role: 'tutor' }).select('name email').sort({ name: 1 }).lean(),
    User.find({ role: 'admin', adminRole: { $ne: null } })
      .select('name email adminRole')
      .populate('adminRole', 'name')
      .sort({ name: 1 })
      .lean(),
  ])

  return res.status(200).json({
    success: true,
    data: {
      countries,
      grades,
      curriculums,
      subjects,
      topics,
      teachers,
      coordinators: coordinators.filter((account) => ['coordinator', 'manager'].includes(String(account.adminRole?.name || '').trim().toLowerCase())),
    },
  })
}

export async function createStudent(req, res) {
  const profile = await getStudentProfileInput(req.body)
  await validateStudentProfile(profile)
  const account = await createProvisionedAccount({
    body: req.body,
    role: 'student',
    singular: 'student',
    createdBy: req.userId,
  })
  Object.assign(account, profile)
  await account.save()

  return res.status(201).json({
    success: true,
    message: `Student account created without email OTP. ${studentStarterTokenCount} starter tokens were granted.`,
    data: {
      student: {
        id: account._id,
        name: account.name,
        email: account.email,
        role: account.role,
        ...profile,
      },
    },
  })
}

export async function updateStudent(req, res) {
  assertValidObjectId(req.params.id, 'student')
  const { name, password } = req.body ?? {}
  const email = normalizeEmail(req.body?.email)
  if (typeof name !== 'string' || !name.trim() || !email) {
    throw createHttpError(400, 'Enter the student name and a valid email address.')
  }

  const cleanName = name.trim()
  if (cleanName.length > 80) throw createHttpError(400, 'Student name must be 80 characters or fewer.')
  const profile = await getStudentProfileInput(req.body, true)
  await validateStudentProfile(profile)

  const account = await User.findOne({ _id: req.params.id, role: 'student' })
  if (!account) throw createHttpError(404, 'Student account not found.')
  if (await User.exists({ email, _id: { $ne: account._id } })) {
    throw createHttpError(409, 'An account with this email already exists.')
  }

  if (password !== undefined && password !== '') {
    if (typeof password !== 'string') throw createHttpError(400, 'Password must be text.')
    const passwordBytes = Buffer.byteLength(password, 'utf8')
    if (password.length < 8 || passwordBytes > 72) {
      throw createHttpError(400, 'Password must be at least 8 characters and no more than 72 bytes.')
    }
    account.password = await bcrypt.hash(password, 12)
  }

  account.name = cleanName
  account.email = email
  Object.assign(account, profile)
  await account.save()

  return res.status(200).json({
    success: true,
    message: 'Student account updated successfully.',
    data: {
      student: {
        id: account._id,
        name: account.name,
        email: account.email,
        emailVerified: account.emailVerified,
        createdAt: account.createdAt,
        ...profile,
      },
    },
  })
}

export async function deleteStudent(req, res) {
  assertValidObjectId(req.params.id, 'student')
  const account = await User.findOne({ _id: req.params.id, role: 'student' })
  if (!account) throw createHttpError(404, 'Student account not found.')
  await assertNoDependentRecords(User, account._id, {
    ignoreModels: ['StudentWallet', 'StudentTestAssignment'],
  })
  await Promise.all([
    StudentWallet.deleteOne({ student: account._id }),
    StudentTestAssignment.deleteMany({ student: account._id }),
  ])
  await account.deleteOne()
  return res.status(200).json({
    success: true,
    message: 'Student account deleted successfully.',
  })
}
