import Question from '../../models/Question.js'
import StudentTestAssignment from '../../models/StudentTestAssignment.js'
import TestAttempt from '../../models/TestAttempt.js'
import TestSeries from '../../models/TestSeries.js'
import User from '../../models/User.js'
import {
  assertValidObjectId,
  createHttpError,
  escapeRegex,
  parsePositiveInteger,
} from '../../utils/adminRequest.js'
import { getStudentWalletSummary } from '../../services/studentAssignments.js'
import { grantStudentTokens } from '../../services/studentWallet.js'

async function assertStudent(req, studentId) {
  assertValidObjectId(studentId, 'student')
  const student = await User.findOne({ _id: studentId, role: 'student' }).select('_id').lean()
  if (!student) throw createHttpError(404, 'Student account not found.')
  return student
}

function getAvailableSeriesFilter() {
  const now = new Date()
  return {
    status: 'published',
    $and: [
      { $or: [{ startDate: null }, { startDate: { $lte: now } }] },
      { $or: [{ endDate: null }, { endDate: { $gte: now } }] },
    ],
  }
}

export async function listAssignableStudents(req, res) {
  const search = req.query.search ?? ''
  if (typeof search !== 'string' || search.length > 100) {
    throw createHttpError(400, 'Student search must be 100 characters or fewer.')
  }

  const page = parsePositiveInteger(req.query.page, 1, 1_000_000)
  const limit = parsePositiveInteger(req.query.limit, 100, 100)
  const filter = { role: 'student' }
  if (search.trim()) {
    const pattern = new RegExp(escapeRegex(search.trim()), 'i')
    filter.$or = [{ name: pattern }, { email: pattern }]
  }

  const [total, students] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter)
      .select('name email')
      .sort({ name: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ])
  return res.status(200).json({
    success: true,
    data: { students },
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  })
}

export async function getStudentWalletForAdmin(req, res) {
  await assertStudent(req, req.params.id)
  const wallet = await getStudentWalletSummary(req.params.id, { includeRevoked: true })
  return res.status(200).json({ success: true, data: { wallet } })
}

export async function grantTokensToStudent(req, res) {
  await assertStudent(req, req.params.id)
  const amount = req.body?.amount
  if (!Number.isSafeInteger(amount) || amount < 1) {
    throw createHttpError(400, 'Token amount must be a positive whole number.')
  }
  const note = req.body?.note === undefined ? '' : req.body.note
  if (typeof note !== 'string' || note.trim().length > 160) {
    throw createHttpError(400, 'Token note must be 160 characters or fewer.')
  }

  await grantStudentTokens({
    studentId: req.params.id,
    adminId: req.userId,
    amount,
    note: note.trim(),
  })
  const wallet = await getStudentWalletSummary(req.params.id, { includeRevoked: true })
  return res.status(200).json({
    success: true,
    message: `${amount} tokens granted to the student.`,
    data: { wallet },
  })
}

export async function listAssignableTestSeries(req, res) {
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
  if (search.length > 100) throw createHttpError(400, 'Test search must be 100 characters or fewer.')
  const filter = getAvailableSeriesFilter()
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i')
    filter.$or = [{ title: pattern }, { code: pattern }]
  }

  const series = await TestSeries.find(filter)
    .select('title code totalQuestions durationMinutes topic')
    .populate({
      path: 'topic',
      select: 'name subject',
      populate: {
        path: 'subject',
        select: 'name curriculum',
        populate: {
          path: 'curriculum',
          select: 'name grade',
          populate: {
            path: 'grade',
            select: 'name country',
            populate: { path: 'country', select: 'name' },
          },
        },
      },
    })
    .sort({ title: 1, _id: 1 })
    .limit(100)
    .lean()
  const questionCounts = series.length
    ? await Question.aggregate([
      {
        $match: {
          testSeries: { $in: series.map((item) => item._id) },
          status: 'active',
        },
      },
      { $group: { _id: '$testSeries', count: { $sum: 1 } } },
    ])
    : []
  const countBySeries = new Map(questionCounts.map((item) => [item._id.toString(), item.count]))
  const testSeries = series
    .filter((item) => (countBySeries.get(item._id.toString()) || 0) >= item.totalQuestions)
    .map((item) => ({
      ...item,
      hierarchy: [
        item.topic?.subject?.curriculum?.grade?.country?.name,
        item.topic?.subject?.curriculum?.grade?.name,
        item.topic?.subject?.curriculum?.name,
        item.topic?.subject?.name,
        item.topic?.name,
      ].filter(Boolean),
    }))
  return res.status(200).json({ success: true, data: { testSeries } })
}

export async function assignTestSeriesToStudent(req, res) {
  await assertStudent(req, req.params.id)
  const testSeriesId = req.body?.testSeriesId
  assertValidObjectId(testSeriesId, 'test series')
  const series = await TestSeries.findOne({
    _id: testSeriesId,
    ...getAvailableSeriesFilter(),
  }).select('title totalQuestions')
  if (!series) throw createHttpError(404, 'Available published test series not found.')

  const activeQuestionCount = await Question.countDocuments({ testSeries: series._id, status: 'active' })
  if (activeQuestionCount < series.totalQuestions) {
    throw createHttpError(409, 'This test series does not have enough active questions to assign.')
  }
  if (await TestAttempt.exists({ student: req.params.id, testSeries: series._id })) {
    throw createHttpError(409, 'This student has already started or completed this test.')
  }

  const existing = await StudentTestAssignment.findOne({ student: req.params.id, testSeries: series._id })
  if (existing && existing.status !== 'revoked') {
    throw createHttpError(409, 'This test series is already assigned to the student.')
  }
  if (existing) {
    existing.status = 'assigned'
    existing.assignedBy = req.userId
    existing.assignedAt = new Date()
    existing.completedAt = null
    await existing.save()
  } else {
    try {
      await StudentTestAssignment.create({
        student: req.params.id,
        testSeries: series._id,
        assignedBy: req.userId,
      })
    } catch (error) {
      if (error.code !== 11000) throw error
      throw createHttpError(409, 'This test assignment was created by another request.')
    }
  }

  const wallet = await getStudentWalletSummary(req.params.id, { includeRevoked: true })
  return res.status(201).json({
    success: true,
    message: `${series.title} assigned to the student. They must complete it before starting other tests.`,
    data: { wallet },
  })
}

export async function revokeStudentTestAssignment(req, res) {
  await assertStudent(req, req.params.id)
  assertValidObjectId(req.params.assignmentId, 'assignment')
  const assignment = await StudentTestAssignment.findOne({
    _id: req.params.assignmentId,
    student: req.params.id,
    status: 'assigned',
  })
  if (!assignment) throw createHttpError(404, 'Pending test assignment not found.')
  if (await TestAttempt.exists({ student: req.params.id, testSeries: assignment.testSeries })) {
    throw createHttpError(409, 'An assignment cannot be removed after the student starts its test.')
  }

  assignment.status = 'revoked'
  assignment.completedAt = null
  await assignment.save()
  const wallet = await getStudentWalletSummary(req.params.id, { includeRevoked: true })
  return res.status(200).json({
    success: true,
    message: 'Test assignment removed.',
    data: { wallet },
  })
}

