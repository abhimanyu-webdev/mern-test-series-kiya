import TestAttempt from '../../models/TestAttempt.js'
import User from '../../models/User.js'
import {
  calculateAttemptScore,
  getAnswerKeySelection,
  getPendingReviewCount,
  validateManualGrades,
} from '../../services/attemptScoring.js'
import {
  assertValidObjectId,
  createHttpError,
  escapeRegex,
  parsePositiveInteger,
} from '../../utils/adminRequest.js'

function getAdminAttempt(attempt) {
  const pendingReviewCount = getPendingReviewCount(attempt)
  return {
    id: attempt._id,
    student: attempt.student,
    testSeries: {
      id: attempt.testSeries,
      title: attempt.testSeriesTitle,
      code: attempt.testSeriesCode,
    },
    status: attempt.status,
    startedAt: attempt.startedAt,
    submittedAt: attempt.submittedAt,
    resultsReleased: attempt.resultsReleased,
    score: attempt.score,
    maxScore: attempt.totalMarks,
    passingMarks: attempt.passingMarks,
    passed: pendingReviewCount === 0 ? attempt.passed : null,
    pendingReviewCount,
    questions: attempt.questionSnapshots.map((question) => ({
      id: question.question,
      questionType: question.questionType,
      questionText: question.questionText,
      questionImage: question.questionImage,
      options: question.options,
      marks: question.marks,
      correctOptionIndexes: question.correctOptionIndexes || [],
      correctAnswer: question.correctAnswer || '',
      acceptedAnswers: question.acceptedAnswers || [],
      modelAnswer: question.modelAnswer || '',
      manualEvaluation: question.manualEvaluation,
      response: {
        selectedOptionIndexes: question.response?.selectedOptionIndexes || [],
        answerText: question.response?.answerText || '',
      },
      awardedMarks: question.awardedMarks,
      reviewStatus: question.reviewStatus,
      reviewedBy: question.reviewedBy,
      reviewedAt: question.reviewedAt,
    })),
  }
}

export async function listAttemptReviews(req, res) {
  const page = parsePositiveInteger(req.query.page, 1, 1000000)
  const limit = parsePositiveInteger(req.query.limit, 10, 100)
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
  if (search.length > 100) throw createHttpError(400, 'Search must be 100 characters or fewer.')

  const filter = {
    status: { $in: ['awaiting_review', 'submitted'] },
  }
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i')
    const users = await User.find({ $or: [{ name: pattern }, { email: pattern }] }).select('_id').lean()
    filter.$and = [{
      $or: [
        { testSeriesTitle: pattern },
        { testSeriesCode: pattern },
        { student: { $in: users.map((user) => user._id) } },
      ],
    }]
  }

  const [attempts, total] = await Promise.all([
    TestAttempt.find(filter)
      .select('student testSeries testSeriesTitle testSeriesCode status resultsReleased score totalMarks passingMarks passed startedAt submittedAt questionSnapshots.reviewStatus')
      .populate({
        path: 'student',
        select: 'name email emailVerified createdAt parentMobile teacher coordinator country grade curriculum subject topic',
        populate: [
          { path: 'teacher', select: 'name email' },
          { path: 'coordinator', select: 'name email' },
          { path: 'country', select: 'name countryCode' },
          { path: 'grade', select: 'name' },
          { path: 'curriculum', select: 'name' },
          { path: 'subject', select: 'name' },
          { path: 'topic', select: 'name code' },
        ],
      })
      .sort({ submittedAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    TestAttempt.countDocuments(filter),
  ])
  return res.status(200).json({
    success: true,
    data: {
      attempts: attempts.map((attempt) => ({
        id: attempt._id,
        student: attempt.student,
        testSeries: { title: attempt.testSeriesTitle, code: attempt.testSeriesCode },
        status: attempt.status,
        resultsReleased: attempt.resultsReleased,
        score: attempt.score,
        maxScore: attempt.totalMarks,
        passingMarks: attempt.passingMarks,
        passed: attempt.passed,
        startedAt: attempt.startedAt,
        submittedAt: attempt.submittedAt,
        pendingReviewCount: getPendingReviewCount(attempt),
      })),
    },
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  })
}

export async function getAttemptReview(req, res) {
  assertValidObjectId(req.params.id, 'attempt')
  const attempt = await TestAttempt.findOne({ _id: req.params.id })
    .select(getAnswerKeySelection())
    .populate('student', 'name email')
  if (!attempt) throw createHttpError(404, 'Test attempt not found.')
  return res.status(200).json({
    success: true,
    data: { attempt: getAdminAttempt(attempt) },
  })
}

export async function gradeAttempt(req, res) {
  assertValidObjectId(req.params.id, 'attempt')
  const attempt = await TestAttempt.findOne({ _id: req.params.id })
    .select(getAnswerKeySelection())
  if (!attempt) throw createHttpError(404, 'Test attempt not found.')
  if (attempt.status === 'in_progress') {
    throw createHttpError(409, 'An in-progress attempt cannot be graded.')
  }

  const pendingIds = new Set(
    attempt.questionSnapshots
      .filter((question) => question.reviewStatus === 'pending')
      .map((question) => question.question.toString()),
  )
  validateManualGrades(attempt, req.body?.grades)
  const reviewedAt = new Date()
  for (const question of attempt.questionSnapshots) {
    if (!pendingIds.has(question.question.toString())) continue
    question.reviewedBy = req.userId
    question.reviewedAt = reviewedAt
  }
  calculateAttemptScore(attempt)
  await attempt.save()
  await attempt.populate('student', 'name email')
  return res.status(200).json({
    success: true,
    message: 'Manual answers graded successfully.',
    data: { attempt: getAdminAttempt(attempt) },
  })
}

export async function releaseAttemptResults(req, res) {
  assertValidObjectId(req.params.id, 'attempt')
  const attempt = await TestAttempt.findOne({ _id: req.params.id })
    .select(getAnswerKeySelection())
  if (!attempt) throw createHttpError(404, 'Test attempt not found.')
  if (attempt.status === 'in_progress') {
    throw createHttpError(409, 'An in-progress attempt cannot have results released.')
  }
  if (getPendingReviewCount(attempt) > 0) {
    throw createHttpError(409, 'Grade all written answers before releasing results.')
  }
  attempt.resultsReleased = true
  attempt.status = 'submitted'
  await attempt.save()
  await attempt.populate('student', 'name email')
  return res.status(200).json({
    success: true,
    message: 'Results released to the student.',
    data: { attempt: getAdminAttempt(attempt) },
  })
}
