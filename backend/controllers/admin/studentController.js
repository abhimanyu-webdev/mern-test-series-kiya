import { createAdminAccountController } from './userAccountController.js'
import StudentTestAssignment from '../../models/StudentTestAssignment.js'
import StudentWallet from '../../models/StudentWallet.js'
import User from '../../models/User.js'
import {
  assertNoDependentRecords,
  assertValidObjectId,
  createHttpError,
  escapeRegex,
  parsePositiveInteger,
} from '../../utils/adminRequest.js'
const controller = createAdminAccountController({ role: 'student', singular: 'student' })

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
      .select('name email emailVerified createdAt')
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

export const createStudent = controller.create
export const updateStudent = controller.update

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
