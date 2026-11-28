import Question from '../../models/Question.js'
import TestSeries from '../../models/TestSeries.js'
import TestTopic from '../../models/TestTopic.js'
import {
  assertNoDependentRecords,
  assertValidObjectId,
  createHttpError,
  escapeRegex,
  parsePositiveInteger,
} from '../../utils/adminRequest.js'
import { resolveHierarchyFilter } from '../../utils/adminHierarchy.js'
import { getCreatorField, withOwnershipFilter } from '../../utils/adminOwnership.js'
import {
  allocateSetNumber,
  getLevelSeriesDefaults,
  hasRequiredActiveQuestionCount,
  isLevelBasedSeries,
  levelQuestionCounts,
  previewNextSetNumber,
} from '../../services/testSeriesSets.js'

const allowedSortFields = new Set(['title', 'code', 'createdAt', 'updatedAt'])
const allowedInputFields = [
  'topic',
  'title',
  'code',
  'instructions',
  'testType',
  'difficulty',
  'difficultyLevel',
  'totalQuestions',
  'totalMarks',
  'passingMarks',
  'durationMinutes',
  'negativeMarkingEnabled',
  'negativeMarks',
  'startDate',
  'endDate',
  'randomizeQuestions',
  'showResultsImmediately',
  'status',
]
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

function getTestSeriesInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createHttpError(400, 'Test series details must be sent as an object.')
  }

  const input = {}
  for (const field of allowedInputFields) {
    if (Object.hasOwn(body, field)) input[field] = body[field]
  }

  if (typeof input.topic === 'string') input.topic = input.topic.trim()
  if (typeof input.title === 'string') {
    input.title = input.title.trim()
    input.titleKey = input.title.toLocaleLowerCase('en')
  }
  if (typeof input.code === 'string') input.code = input.code.trim().toUpperCase()
  if (typeof input.instructions === 'string') input.instructions = input.instructions.trim()
  for (const field of ['testType', 'difficulty', 'status']) {
    if (typeof input[field] === 'string') input[field] = input[field].toLowerCase()
  }
  for (const field of ['totalQuestions', 'durationMinutes']) {
    if (!Object.hasOwn(input, field)) continue
    if (typeof input[field] === 'string' && /^\d+$/.test(input[field])) {
      input[field] = Number(input[field])
    } else if (typeof input[field] !== 'number' || !Number.isInteger(input[field])) {
      throw createHttpError(400, `${field === 'totalQuestions' ? 'Total questions' : 'Duration'} must be a whole number.`)
    }
  }
  for (const field of ['totalMarks', 'passingMarks', 'negativeMarks']) {
    if (!Object.hasOwn(input, field)) continue
    if (typeof input[field] === 'string' && /^\d+(\.\d{1,2})?$/.test(input[field])) {
      input[field] = Number(input[field])
    } else if (typeof input[field] !== 'number' || !Number.isFinite(input[field])) {
      throw createHttpError(400, 'Marks must be valid numbers with at most two decimal places.')
    }
  }
  for (const field of ['negativeMarkingEnabled', 'randomizeQuestions', 'showResultsImmediately']) {
    if (Object.hasOwn(input, field) && typeof input[field] !== 'boolean') {
      throw createHttpError(400, `${field} must be true or false.`)
    }
  }
  for (const field of ['startDate', 'endDate']) {
    if (!Object.hasOwn(input, field)) continue
    if (input[field] === '' || input[field] === null) {
      input[field] = null
    } else {
      const date = new Date(input[field])
      if (Number.isNaN(date.getTime())) throw createHttpError(400, `${field} must be a valid date.`)
      input[field] = date
    }
  }

  return input
}

async function validateTopic(topicId) {
  assertValidObjectId(topicId, 'topic')
  if (!await TestTopic.exists({ _id: topicId })) {
    throw createHttpError(404, 'Selected test topic was not found.')
  }
}

function validateTestSeriesValues(input, existing = {}) {
  const values = { ...existing, ...input }
  if (values.passingMarks > values.totalMarks) {
    throw createHttpError(400, 'Passing marks cannot exceed total marks.')
  }
  if (!values.negativeMarkingEnabled && values.negativeMarks > 0) {
    throw createHttpError(400, 'Negative marks must be zero when negative marking is disabled.')
  }
  if (values.startDate && values.endDate && values.endDate <= values.startDate) {
    throw createHttpError(400, 'End date must be later than start date.')
  }
}

async function ensurePublishable(testSeriesId, totalQuestions, targetStatus, difficultyLevel) {
  if (targetStatus !== 'published') return
  const activeQuestionCount = await Question.countDocuments({ testSeries: testSeriesId, status: 'active' })
  if (!hasRequiredActiveQuestionCount({ difficultyLevel, totalQuestions }, activeQuestionCount)) {
    throw createHttpError(
      409,
      `Add exactly ${totalQuestions} active questions before publishing this test series (${activeQuestionCount}/${totalQuestions} active).`,
    )
  }
}

export async function previewTestSeriesSetNumber(req, res) {
  assertValidObjectId(req.query.topic, 'topic')
  const setNumber = await previewNextSetNumber(req.query.topic, req.query.difficultyLevel)
  return res.status(200).json({ success: true, data: { setNumber } })
}

function handleDuplicateTestSeries(error) {
  if (error.code !== 11000) throw error
  const field = Object.keys(error.keyPattern || {})[0]
  const message = field === 'code'
    ? 'A test series with this code already exists.'
    : field?.startsWith('setScope.')
      ? 'A conflicting set number was allocated. Please retry creating this test series.'
    : 'A test series with this title already exists in the selected topic.'
  throw createHttpError(409, message)
}

export async function listTestSeriesOptions(req, res) {
  assertValidObjectId(req.query.topic, 'topic')
  if (!await TestTopic.exists({ _id: req.query.topic })) {
    throw createHttpError(404, 'Selected test topic was not found.')
  }

  const testSeries = await TestSeries.find(withOwnershipFilter(req, { topic: req.query.topic }))
    .select('title code status testType totalQuestions difficultyLevel setNumber')
    .sort({ title: 1 })
    .lean()
  return res.status(200).json({ success: true, data: { testSeries } })
}

export async function listTestSeries(req, res) {
  const page = parsePositiveInteger(req.query.page, 1, 1000000)
  const limit = parsePositiveInteger(req.query.limit, 10, 100)
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
  const sortBy = req.query.sortBy || 'createdAt'
  const sortOrder = req.query.sortOrder || 'desc'

  if (search.length > 100) throw createHttpError(400, 'Search must be 100 characters or fewer.')
  if (!allowedSortFields.has(sortBy)) throw createHttpError(400, 'Unsupported sort field.')
  if (!['asc', 'desc'].includes(sortOrder)) throw createHttpError(400, 'Sort order must be asc or desc.')

  const filter = withOwnershipFilter(req, await resolveHierarchyFilter(req.query, 'testSeries') || {})
  if (req.query.testType !== undefined) {
    if (!['practice_test', 'mock_test', 'assessment', 'exam'].includes(req.query.testType)) {
      throw createHttpError(400, 'Unsupported test type.')
    }
    filter.testType = req.query.testType
  }
  if (req.query.status !== undefined) {
    if (!['draft', 'published', 'inactive'].includes(req.query.status)) {
      throw createHttpError(400, 'Status must be draft, published, or inactive.')
    }
    filter.status = req.query.status
  }
  if (req.query.difficultyLevel !== undefined) {
    if (!Object.hasOwn(levelQuestionCounts, req.query.difficultyLevel)) {
      throw createHttpError(400, 'Difficulty level must be Beginner, Intermediate, or Advance.')
    }
    filter.difficultyLevel = req.query.difficultyLevel
  }
  if (req.query.setNumber !== undefined) {
    const setNumber = Number(req.query.setNumber)
    if (!Number.isInteger(setNumber) || setNumber < 1) throw createHttpError(400, 'Set number must be a positive whole number.')
    filter.setNumber = setNumber
  }
  if (search) {
    const searchPattern = new RegExp(escapeRegex(search), 'i')
    filter.$or = [{ title: searchPattern }, { code: searchPattern }]
  }

  const [records, total] = await Promise.all([
    TestSeries.find(filter)
      .populate(populatedTopic)
      .sort({ [sortBy]: sortOrder === 'asc' ? 1 : -1, title: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    TestSeries.countDocuments(filter),
  ])
  const counts = records.length
    ? await Question.aggregate([
      {
        $match: { testSeries: { $in: records.map((record) => record._id) } },
      },
      {
        $group: {
          _id: '$testSeries',
          count: { $sum: 1 },
          activeCount: { $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] } },
        },
      },
    ])
    : []
  const countBySeries = new Map(counts.map((record) => [record._id.toString(), record]))
  const testSeries = records.map((record) => ({
    ...record,
    questionCount: countBySeries.get(record._id.toString())?.count || 0,
    activeQuestionCount: countBySeries.get(record._id.toString())?.activeCount || 0,
  }))

  return res.status(200).json({
    success: true,
    data: { testSeries },
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  })
}

export async function getTestSeries(req, res) {
  assertValidObjectId(req.params.id, 'test series')
  const testSeries = await TestSeries.findOne(withOwnershipFilter(req, { _id: req.params.id }))
    .populate(populatedTopic)
    .lean()
  if (!testSeries) throw createHttpError(404, 'Test series not found.')
  const [questionCount, activeQuestionCount] = await Promise.all([
    Question.countDocuments({ testSeries: testSeries._id }),
    Question.countDocuments({ testSeries: testSeries._id, status: 'active' }),
  ])
  return res.status(200).json({
    success: true,
    data: { testSeries: { ...testSeries, questionCount, activeQuestionCount } },
  })
}

export async function createTestSeries(req, res) {
  const input = getTestSeriesInput(req.body)
  if (!input.topic || !input.title || !input.code) {
    throw createHttpError(400, 'Topic, test series title, and code are required.')
  }
  const levelDefaults = getLevelSeriesDefaults(input.difficultyLevel)
  input.totalQuestions = levelDefaults.totalQuestions
  if (!Object.hasOwn(input, 'status')) input.status = levelDefaults.status
  validateTestSeriesValues(input)
  await validateTopic(input.topic)
  if (input.status === 'published') {
    throw createHttpError(409, 'Create this test series as a draft, add its questions, then publish it.')
  }

  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const allocation = await allocateSetNumber(input.topic, input.difficultyLevel)
      const testSeries = await TestSeries.create({
        ...input,
        ...allocation,
        ...getCreatorField(req),
      })
      await testSeries.populate(populatedTopic)
      return res.status(201).json({
        success: true,
        message: 'Test series created successfully.',
        data: { testSeries: { ...testSeries.toJSON(), questionCount: 0, activeQuestionCount: 0 } },
      })
    } catch (error) {
      const isSetNumberRace = error.code === 11000
        && Object.keys(error.keyPattern || {}).some((field) => field.startsWith('setScope.'))
      if (isSetNumberRace && attempt < 4) continue
      handleDuplicateTestSeries(error)
      throw error
    }
  }
  throw createHttpError(503, 'A unique set number could not be allocated. Please retry.')
}

export async function updateTestSeries(req, res) {
  assertValidObjectId(req.params.id, 'test series')
  const input = getTestSeriesInput(req.body)
  if (Object.keys(input).length === 0) {
    throw createHttpError(400, 'Provide at least one test series field to update.')
  }
  if (Object.hasOwn(input, 'topic')) {
    if (!input.topic) throw createHttpError(400, 'Topic is required.')
    await validateTopic(input.topic)
  }
  if (Object.hasOwn(input, 'title') && !input.title) {
    throw createHttpError(400, 'Test series title is required.')
  }
  if (Object.hasOwn(input, 'code') && !input.code) {
    throw createHttpError(400, 'Test series code is required.')
  }
  if (!await TestSeries.exists(withOwnershipFilter(req, { _id: req.params.id }))) {
    throw createHttpError(404, 'Test series not found.')
  }

  try {
    const existing = await TestSeries.findOne(withOwnershipFilter(req, { _id: req.params.id })).lean()
    validateTestSeriesValues(input, existing)
    if (isLevelBasedSeries(existing)) {
      if (Object.hasOwn(input, 'difficultyLevel') && input.difficultyLevel !== existing.difficultyLevel) {
        throw createHttpError(409, 'A test series difficulty level cannot be changed after its set number is allocated.')
      }
      if (Object.hasOwn(input, 'topic') && input.topic !== existing.topic.toString()) {
        throw createHttpError(409, 'A test series topic cannot be changed after its set number is allocated.')
      }
      if (Object.hasOwn(input, 'totalQuestions') && input.totalQuestions !== existing.totalQuestions) {
        throw createHttpError(400, `${existing.difficultyLevel} test series must contain exactly ${existing.totalQuestions} questions.`)
      }
    } else if (Object.hasOwn(input, 'difficultyLevel')) {
      throw createHttpError(409, 'Legacy test series keep their existing numbering and cannot be assigned a level.')
    }
    const targetStatus = input.status || existing.status
    const targetQuestionCount = input.totalQuestions ?? existing.totalQuestions
    await ensurePublishable(existing._id, targetQuestionCount, targetStatus, existing.difficultyLevel)

    const testSeries = await TestSeries.findOneAndUpdate(withOwnershipFilter(req, { _id: req.params.id }), input, {
      new: true,
      runValidators: true,
    })
      .populate(populatedTopic)
      .lean()
    return res.status(200).json({
      success: true,
      message: 'Test series updated successfully.',
      data: { testSeries },
    })
  } catch (error) {
    handleDuplicateTestSeries(error)
    throw error
  }
}

export async function deleteTestSeries(req, res) {
  assertValidObjectId(req.params.id, 'test series')
  const testSeries = await TestSeries.findOne(withOwnershipFilter(req, { _id: req.params.id }))
  if (!testSeries) throw createHttpError(404, 'Test series not found.')

  await assertNoDependentRecords(TestSeries, testSeries._id)
  await testSeries.deleteOne()
  return res.status(200).json({ success: true, message: 'Test series deleted successfully.' })
}
