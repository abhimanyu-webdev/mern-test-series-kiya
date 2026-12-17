import Question from '../../models/Question.js'
import TestAttempt from '../../models/TestAttempt.js'
import TestSeries from '../../models/TestSeries.js'
import User from '../../models/User.js'
import {
  assertValidObjectId,
  createHttpError,
  escapeRegex,
  parsePositiveInteger,
} from '../../utils/adminRequest.js'
import { resolveHierarchyFilter } from '../../utils/adminHierarchy.js'
import {
  finalizeAttempt,
  getAnswerKeySelection,
  getPendingReviewCount,
  isObjectiveAnswerCorrect,
} from '../../services/attemptScoring.js'
import { sendAdminSettingsNotification } from '../../services/emailService.js'
import {
  completeAssignmentForAttempt,
  enforceAssignedTestGate,
  getPendingAssignedTestSeriesIds,
} from '../../services/studentAssignments.js'
import { chargeTokensForTest } from '../../services/studentWallet.js'
import { hasRequiredActiveQuestionCount, isLevelBasedSeries } from '../../services/testSeriesSets.js'
import { toStudentOption } from '../../services/questionRules.js'

const questionSelection = [
  'questionType',
  'questionText',
  'readingPassage',
  'questionImage',
  'options',
  'marks',
  'negativeMarks',
  'manualEvaluation',
  '+correctOptionIndexes',
  '+correctAnswer',
  '+acceptedAnswers',
  '+modelAnswer',
].join(' ')
const populatedTopic = {
  path: 'topic',
  select: 'name code subject',
  populate: {
    path: 'subject',
    select: 'name curriculum',
    populate: {
      path: 'curriculum',
      select: 'name grade',
      populate: {
        path: 'grade',
        select: 'name country',
        populate: { path: 'country', select: 'name countryCode' },
      },
    },
  },
}

function isAvailableNow(series, now = new Date()) {
  return (!series.startDate || series.startDate <= now)
    && (!series.endDate || series.endDate >= now)
}

async function getAvailableSeries(id) {
  assertValidObjectId(id, 'test series')
  const series = await TestSeries.findOne({ _id: id, status: 'published' })
    .populate(populatedTopic)
  if (!series) throw createHttpError(404, 'Published test series not found.')
  const now = new Date()
  if (series.startDate && series.startDate > now) {
    throw createHttpError(409, 'This test series is not open yet.')
  }
  if (series.endDate && series.endDate < now) {
    throw createHttpError(409, 'This test series is no longer available.')
  }
  return series
}

function notifyTestSubmission(attempt) {
  void (async () => {
    const student = await User.findById(attempt.student).select('name email').lean()
    if (!student) return
    await sendAdminSettingsNotification('testSubmission', {
      subject: 'A Kiya Learning test was submitted',
      text: `${student.name} (${student.email}) submitted "${attempt.testSeriesTitle}" (${attempt.testSeriesCode}).`,
    })
  })().catch((error) => {
    console.error('Test submission notification could not be sent:', error.message)
  })
}

async function finalizeStudentAttempt(attempt) {
  if (attempt.status !== 'in_progress') return false
  for (const question of attempt.questionSnapshots) question.isLocked = true
  await finalizeAttempt(attempt)
  await completeAssignmentForAttempt(attempt)
  notifyTestSubmission(attempt)
  return true
}

function getQuestionTimeLimitSeconds(attempt) {
  const questionCount = attempt.questionSnapshots.length
  const totalSeconds = attempt.durationMinutes * 60
  return questionCount ? totalSeconds / questionCount : 0
}

function getQuestionDeadline(attempt) {
  const startedAt = attempt.activeQuestionStartedAt || attempt.startedAt
  const timeLimit = getQuestionTimeLimitSeconds(attempt)
  return new Date(startedAt.getTime() + timeLimit * 1000)
}

async function advanceTimedOutQuestions(attempt, now = new Date()) {
  if (attempt.status !== 'in_progress' || !attempt.questionSnapshots.length) return false
  if (!Number.isInteger(attempt.activeQuestionIndex)) attempt.activeQuestionIndex = 0
  if (!attempt.activeQuestionStartedAt) {
    attempt.activeQuestionStartedAt = now
    await attempt.save()
    return false
  }

  let changed = false
  while (attempt.activeQuestionIndex < attempt.questionSnapshots.length) {
    const deadline = getQuestionDeadline(attempt)
    if (now < deadline) break

    attempt.questionSnapshots[attempt.activeQuestionIndex].isLocked = true
    if (attempt.activeQuestionIndex === attempt.questionSnapshots.length - 1) {
      await finalizeStudentAttempt(attempt)
      return true
    }

    attempt.activeQuestionIndex += 1
    attempt.activeQuestionStartedAt = deadline
    changed = true
  }
  if (changed) await attempt.save()
  return changed
}

function getPublicQuestion(question, showResult) {
  return {
    id: question.question.toString(),
    questionType: question.questionType,
    questionText: question.questionText,
    readingPassage: question.readingPassage || '',
    questionImage: question.questionImage,
    options: question.options,
    marks: question.marks,
    response: {
      selectedOptionIndexes: question.response?.selectedOptionIndexes || [],
      answerText: question.response?.answerText || '',
    },
    isLocked: Boolean(question.isLocked),
    ...(showResult ? {
      isCorrect: question.awardedMarks >= question.marks,
      correctOptionIndexes: question.correctOptionIndexes || [],
      correctAnswer: question.correctAnswer || '',
      acceptedAnswers: question.acceptedAnswers || [],
      modelAnswer: question.modelAnswer || '',
    } : {}),
  }
}

function getPublicAttempt(attempt) {
  const pendingReviewCount = getPendingReviewCount(attempt)
  const scoreIsFinal = pendingReviewCount === 0 && attempt.status !== 'in_progress'
  const canShowScore = attempt.resultsReleased && attempt.status !== 'in_progress'
  const canShowQuestionResults = attempt.resultsReleased && scoreIsFinal
  const activeQuestionIndex = attempt.questionSnapshots.length
    ? Math.min(attempt.activeQuestionIndex || 0, attempt.questionSnapshots.length - 1)
    : 0
  return {
    id: attempt._id,
    testSeries: {
      id: attempt.testSeries,
      title: attempt.testSeriesTitle,
      code: attempt.testSeriesCode,
    },
    status: attempt.status,
    startedAt: attempt.startedAt,
    deadlineAt: attempt.deadlineAt,
    submittedAt: attempt.submittedAt,
    timeExpired: Boolean(attempt.submittedAt && attempt.submittedAt >= attempt.deadlineAt),
    activeQuestionIndex,
    currentQuestionDeadlineAt: attempt.status === 'in_progress'
      ? getQuestionDeadline(attempt)
      : null,
    resultsReleased: attempt.resultsReleased,
    scoreIsFinal,
    pendingReviewCount,
    score: canShowScore ? attempt.score : null,
    maxScore: canShowScore ? attempt.totalMarks : null,
    passed: canShowScore && scoreIsFinal ? attempt.passed : null,
    questions: attempt.questionSnapshots.map((question) => getPublicQuestion(question, canShowQuestionResults)),
  }
}

function getAttemptSummary(attempt) {
  const pendingReviewCount = getPendingReviewCount(attempt)
  const scoreIsFinal = pendingReviewCount === 0 && attempt.status !== 'in_progress'
  return {
    id: attempt._id,
    testSeries: {
      id: attempt.testSeries,
      title: attempt.testSeriesTitle,
      code: attempt.testSeriesCode,
    },
    status: attempt.status,
    startedAt: attempt.startedAt,
    submittedAt: attempt.submittedAt,
    resultsReleased: attempt.resultsReleased,
    scoreIsFinal,
    pendingReviewCount,
    score: attempt.resultsReleased && attempt.status !== 'in_progress' ? attempt.score : null,
    maxScore: attempt.resultsReleased && attempt.status !== 'in_progress' ? attempt.totalMarks : null,
    passed: attempt.resultsReleased && scoreIsFinal ? attempt.passed : null,
  }
}

export async function listAvailableTestSeries(req, res) {
  const page = parsePositiveInteger(req.query.page, 1, 1000000)
  const limit = parsePositiveInteger(req.query.limit, 10, 50)
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
  if (search.length > 100) throw createHttpError(400, 'Search must be 100 characters or fewer.')

  const now = new Date()
  const filter = {
    status: 'published',
    $and: [
      { $or: [{ startDate: null }, { startDate: { $lte: now } }] },
      { $or: [{ endDate: null }, { endDate: { $gte: now } }] },
    ],
  }
  const hierarchyFilter = await resolveHierarchyFilter(req.query, 'testSeries')
  if (hierarchyFilter) Object.assign(filter, hierarchyFilter)
  const pendingAssignedIds = await getPendingAssignedTestSeriesIds(req.userId)
  if (pendingAssignedIds.length) filter._id = { $in: pendingAssignedIds }
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i')
    filter.$or = [{ title: pattern }, { code: pattern }]
  }

  const [records, total] = await Promise.all([
    TestSeries.find(filter)
      .select('topic title code instructions testType difficulty totalQuestions totalMarks passingMarks durationMinutes negativeMarkingEnabled negativeMarks startDate endDate showResultsImmediately randomizeQuestions')
      .populate(populatedTopic)
      .sort({ title: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    TestSeries.countDocuments(filter),
  ])
  const ids = records.map((record) => record._id)
  const [counts, attempts] = await Promise.all([
    ids.length
      ? Question.aggregate([
        { $match: { testSeries: { $in: ids }, status: 'active' } },
        { $group: { _id: '$testSeries', count: { $sum: 1 } } },
      ])
      : [],
    ids.length
      ? TestAttempt.find({ student: req.userId, testSeries: { $in: ids } })
        .select('testSeries status resultsReleased score passed totalMarks questionSnapshots.reviewStatus')
        .lean()
      : [],
  ])
  const countBySeries = new Map(counts.map((item) => [item._id.toString(), item.count]))
  const attemptBySeries = new Map(attempts.map((item) => [item.testSeries.toString(), item]))
  const testSeries = records.map((record) => {
    const activeQuestionCount = countBySeries.get(record._id.toString()) || 0
    const existingAttempt = attemptBySeries.get(record._id.toString())
    return {
      ...record,
      activeQuestionCount,
      tokenCost: record.totalQuestions,
      canStart: hasRequiredActiveQuestionCount(record, activeQuestionCount) && !existingAttempt,
      hasAttempt: Boolean(existingAttempt),
      previousAttempt: existingAttempt ? getAttemptSummary(existingAttempt) : null,
    }
  })

  return res.status(200).json({
    success: true,
    data: { testSeries },
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  })
}

export async function getAvailableTestSeries(req, res) {
  const series = await getAvailableSeries(req.params.id)
  if (!req.adminAccess) await enforceAssignedTestGate(req.userId, series._id)
  const [activeQuestionCount, attempt] = await Promise.all([
    Question.countDocuments({ testSeries: series._id, status: 'active' }),
    TestAttempt.findOne({ student: req.userId, testSeries: series._id })
      .select('testSeries status resultsReleased score passed totalMarks questionSnapshots.reviewStatus')
      .lean(),
  ])
  const record = series.toObject()
  return res.status(200).json({
    success: true,
    data: {
      testSeries: {
        id: record._id,
        title: record.title,
        code: record.code,
        instructions: record.instructions,
        testType: record.testType,
        difficulty: record.difficulty,
        totalQuestions: record.totalQuestions,
        tokenCost: record.totalQuestions,
        totalMarks: record.totalMarks,
        passingMarks: record.passingMarks,
        durationMinutes: record.durationMinutes,
        negativeMarkingEnabled: record.negativeMarkingEnabled,
        startDate: record.startDate,
        endDate: record.endDate,
        topic: record.topic,
        activeQuestionCount,
        canStart: hasRequiredActiveQuestionCount(record, activeQuestionCount) && !attempt,
        hasAttempt: Boolean(attempt),
        previousAttempt: attempt ? getAttemptSummary(attempt) : null,
      },
    },
  })
}

async function selectQuestions(series) {
  if (series.randomizeQuestions) {
    const sampled = await Question.aggregate([
      { $match: { testSeries: series._id, status: 'active' } },
      { $sample: { size: series.totalQuestions } },
      { $project: { _id: 1 } },
    ])
    const selectedIds = sampled.map((question) => question._id)
    const questions = await Question.find({ _id: { $in: selectedIds }, status: 'active' })
      .select(questionSelection)
      .lean()
    const byId = new Map(questions.map((question) => [question._id.toString(), question]))
    return selectedIds.map((id) => byId.get(id.toString())).filter(Boolean)
  }
  return Question.find({ testSeries: series._id, status: 'active' })
    .select(questionSelection)
    .sort({ createdAt: 1, _id: 1 })
    .limit(series.totalQuestions)
    .lean()
}

export async function startTestAttempt(req, res) {
  const series = await getAvailableSeries(req.params.id)
  const isAdminAttempt = Boolean(req.adminAccess)
  const existingAttempt = isAdminAttempt
    ? null
    : await TestAttempt.findOne({ student: req.userId, testSeries: series._id }).select(getAnswerKeySelection())
  if (existingAttempt && !isAdminAttempt) {
    if (existingAttempt.status === 'in_progress' && existingAttempt.deadlineAt > new Date()) {
      await advanceTimedOutQuestions(existingAttempt)
      return res.status(200).json({
        success: true,
        message: existingAttempt.status === 'in_progress' ? 'Continue your existing attempt.' : 'Your test attempt has been submitted.',
        data: { attempt: getPublicAttempt(existingAttempt) },
      })
    }
    if (existingAttempt.status === 'in_progress') {
      await finalizeStudentAttempt(existingAttempt)
      return res.status(200).json({
        success: true,
        message: 'Your time expired; the attempt has been submitted.',
        data: { attempt: getPublicAttempt(existingAttempt) },
      })
    }
    throw createHttpError(409, 'You have already used your attempt for this test series.')
  }

  await enforceAssignedTestGate(req.userId, series._id)
  const activeQuestionCount = await Question.countDocuments({ testSeries: series._id, status: 'active' })
  if (!hasRequiredActiveQuestionCount(series, activeQuestionCount)) {
    const requirement = isLevelBasedSeries(series)
      ? `exactly ${series.totalQuestions} active questions`
      : `at least ${series.totalQuestions} active questions`
    throw createHttpError(
      409,
      `This test is not ready to start: it requires ${requirement}, but currently has ${activeQuestionCount}. Please contact the administrator.`,
    )
  }
  const questions = await selectQuestions(series)
  if (questions.length !== series.totalQuestions) {
    throw createHttpError(409, 'This test is not ready yet. Please contact the administrator.')
  }

  if (!req.adminAccess) {
    await chargeTokensForTest({
      studentId: req.userId,
      testSeriesId: series._id,
      testSeriesTitle: series.title,
      amount: series.totalQuestions,
    })
  }

  const startedAt = new Date()
  try {
    const attempt = await TestAttempt.create({
      isAdminAttempt,
      student: req.userId,
      testSeries: series._id,
      testSeriesTitle: series.title,
      testSeriesCode: series.code,
      status: 'in_progress',
      questionSnapshots: questions.map((question) => ({
        question: question._id,
        questionType: question.questionType,
        questionText: question.questionText,
        readingPassage: question.readingPassage,
        questionImage: question.questionImage,
        options: (question.options || []).map(toStudentOption),
        marks: question.marks,
        negativeMarks: question.negativeMarks,
        manualEvaluation: question.manualEvaluation,
        correctOptionIndexes: question.correctOptionIndexes || [],
        correctAnswer: question.correctAnswer || '',
        acceptedAnswers: question.acceptedAnswers || [],
        modelAnswer: question.modelAnswer || '',
      })),
      activeQuestionIndex: 0,
      activeQuestionStartedAt: startedAt,
      totalMarks: series.totalMarks,
      passingMarks: series.passingMarks,
      negativeMarkingEnabled: series.negativeMarkingEnabled,
      negativeMarks: series.negativeMarks,
      durationMinutes: series.durationMinutes,
      showResultsImmediately: series.showResultsImmediately,
      resultsReleased: series.showResultsImmediately,
      startedAt,
      deadlineAt: new Date(startedAt.getTime() + series.durationMinutes * 60 * 1000),
    })
    return res.status(201).json({
      success: true,
      message: 'Test attempt started.',
      data: { attempt: getPublicAttempt(attempt) },
    })
  } catch (error) {
    if (error.code === 11000) {
      throw createHttpError(409, 'You have already used your attempt for this test series.')
    }
    throw error
  }
}

async function findStudentAttempt(id, studentId) {
  assertValidObjectId(id, 'attempt')
  const attempt = await TestAttempt.findOne({ _id: id, student: studentId })
    .select(getAnswerKeySelection())
  if (!attempt) throw createHttpError(404, 'Test attempt not found.')
  if (attempt.status === 'in_progress' && attempt.deadlineAt <= new Date()) {
    await finalizeStudentAttempt(attempt)
  } else {
    await advanceTimedOutQuestions(attempt)
  }
  return attempt
}

export async function getStudentAttempt(req, res) {
  const attempt = await findStudentAttempt(req.params.id, req.userId)
  return res.status(200).json({
    success: true,
    data: { attempt: getPublicAttempt(attempt) },
  })
}

export async function listStudentAttempts(req, res) {
  const page = parsePositiveInteger(req.query.page, 1, 1000000)
  const limit = parsePositiveInteger(req.query.limit, 10, 50)
  const [attempts, total] = await Promise.all([
    TestAttempt.find({ student: req.userId })
      .select('testSeries testSeriesTitle testSeriesCode status resultsReleased score passed totalMarks startedAt submittedAt questionSnapshots.reviewStatus')
      .sort({ startedAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    TestAttempt.countDocuments({ student: req.userId }),
  ])
  return res.status(200).json({
    success: true,
    data: { attempts: attempts.map(getAttemptSummary) },
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  })
}

function validateAnswerInput(question, body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createHttpError(400, 'Answer details must be sent as an object.')
  }
  const isChoice = ['single_choice', 'multiple_choice'].includes(question.questionType)
  if (isChoice) {
    if (!Array.isArray(body.selectedOptionIndexes)) {
      throw createHttpError(400, 'Select one or more valid options.')
    }
    const selected = body.selectedOptionIndexes
    if (selected.some((index) => !Number.isInteger(index) || index < 0 || index >= question.options.length)
      || new Set(selected).size !== selected.length) {
      throw createHttpError(400, 'Selected options are invalid.')
    }
    if (question.questionType === 'single_choice' && selected.length > 1) {
      throw createHttpError(400, 'Choose only one answer for this question.')
    }
    return { selectedOptionIndexes: selected, answerText: '' }
  }

  if (typeof body.answerText !== 'string' || body.answerText.length > 8000) {
    throw createHttpError(400, 'Answer text must be a string of 8,000 characters or fewer.')
  }
  const answerText = body.answerText.trim()
  if (question.questionType === 'true_false' && answerText && !['true', 'false'].includes(answerText.toLowerCase())) {
    throw createHttpError(400, 'Choose True or False.')
  }
  return { selectedOptionIndexes: [], answerText }
}

export async function saveStudentAnswer(req, res) {
  const attempt = await findStudentAttempt(req.params.id, req.userId)
  if (attempt.status !== 'in_progress') {
    return res.status(409).json({
      success: false,
      message: 'This test attempt has already been submitted.',
      data: { attempt: getPublicAttempt(attempt) },
    })
  }
  if (attempt.deadlineAt <= new Date()) {
    return res.status(409).json({
      success: false,
      message: 'Time is up. Your attempt has been submitted.',
      data: { attempt: getPublicAttempt(attempt) },
    })
  }
  if (!req.body || typeof req.body.questionId !== 'string') {
    throw createHttpError(400, 'Question ID is required.')
  }
  assertValidObjectId(req.body.questionId, 'question')
  const question = attempt.questionSnapshots.find((item) => item.question.toString() === req.body.questionId)
  if (!question) throw createHttpError(404, 'Question is not part of this test attempt.')
  const activeQuestion = attempt.questionSnapshots[attempt.activeQuestionIndex]
  if (question !== activeQuestion || question.isLocked) {
    return res.status(409).json({
      success: false,
      message: 'This question is locked. Continue with the active question.',
      data: { attempt: getPublicAttempt(attempt) },
    })
  }
  question.response = validateAnswerInput(question, req.body)
  await attempt.save()
  return res.status(200).json({
    success: true,
    message: 'Answer saved.',
    data: {
      questionId: question.question,
      savedAt: new Date(),
      isCorrect: isObjectiveAnswerCorrect(question),
    },
  })
}

export async function advanceStudentQuestion(req, res) {
  const attempt = await findStudentAttempt(req.params.id, req.userId)
  if (attempt.status !== 'in_progress') {
    return res.status(200).json({
      success: true,
      message: 'The test attempt has already been submitted.',
      data: { attempt: getPublicAttempt(attempt) },
    })
  }
  if (typeof req.body?.questionId !== 'string') {
    throw createHttpError(400, 'Question ID is required to continue.')
  }
  assertValidObjectId(req.body.questionId, 'question')
  const question = attempt.questionSnapshots[attempt.activeQuestionIndex]
  if (!question || question.question.toString() !== req.body.questionId) {
    return res.status(200).json({
      success: true,
      message: 'The active question changed.',
      data: { attempt: getPublicAttempt(attempt) },
    })
  }
  const automatic = req.body.automatic === true
  if (automatic && new Date() < getQuestionDeadline(attempt)) {
    return res.status(200).json({
      success: true,
      message: 'The active question is still within its time limit.',
      data: { attempt: getPublicAttempt(attempt) },
    })
  }
  if (attempt.activeQuestionIndex === attempt.questionSnapshots.length - 1) {
    if (!automatic) throw createHttpError(409, 'Submit the test after the final question.')
    await finalizeStudentAttempt(attempt)
    return res.status(200).json({
      success: true,
      message: 'The final question timed out; the test was submitted.',
      data: { attempt: getPublicAttempt(attempt) },
    })
  }

  question.isLocked = true
  attempt.activeQuestionIndex += 1
  attempt.activeQuestionStartedAt = new Date()
  await attempt.save()
  return res.status(200).json({
    success: true,
    message: 'The next question is ready.',
    data: { attempt: getPublicAttempt(attempt) },
  })
}

export async function submitStudentAttempt(req, res) {
  const attempt = await findStudentAttempt(req.params.id, req.userId)
  await finalizeStudentAttempt(attempt)
  return res.status(200).json({
    success: true,
    message: 'Test submitted successfully.',
    data: { attempt: getPublicAttempt(attempt) },
  })
}
