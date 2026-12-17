import Question from '../../models/Question.js'
import TestSeries from '../../models/TestSeries.js'
import {
  assertNoDependentRecords,
  assertValidObjectId,
  createHttpError,
  escapeRegex,
  parsePositiveInteger,
} from '../../utils/adminRequest.js'
import { resolveHierarchyFilter } from '../../utils/adminHierarchy.js'
import { getCreatorField, withOwnershipFilter } from '../../utils/adminOwnership.js'
import { removeQuestionImage, getVerifiedQuestionImageExtension, saveQuestionImage } from '../../utils/questionUploads.js'
import {
  canAddQuestion,
  hasRequiredActiveQuestionCount,
  isLevelBasedSeries,
  levelQuestionCounts,
} from '../../services/testSeriesSets.js'
import TestAttempt from '../../models/TestAttempt.js'
import { hasCompleteChoiceOptions, hasQuestionPrompt } from '../../services/questionRules.js'

const questionTypes = new Set([
  'single_choice',
  'multiple_choice',
  'true_false',
  'fill_blanks',
  'short_answer',
  'long_answer',
])
const allowedSortFields = new Set(['createdAt', 'updatedAt', 'questionType', 'difficulty', 'marks'])
const allowedInputFields = [
  'testSeries',
  'questionType',
  'questionText',
  'readingPassage',
  'questionImage',
  'options',
  'correctOptionIndexes',
  'correctAnswer',
  'acceptedAnswers',
  'modelAnswer',
  'manualEvaluation',
  'marks',
  'negativeMarks',
  'difficulty',
  'explanation',
  'solution',
  'status',
]
const adminAnswerFields = '+correctOptionIndexes +correctAnswer +acceptedAnswers +modelAnswer +explanation +solution'
const populatedSeries = {
  path: 'testSeries',
  select: 'title code topic',
  populate: {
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
  },
}

function getQuestionInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createHttpError(400, 'Question details must be sent as an object.')
  }
  const input = {}
  for (const field of allowedInputFields) {
    if (Object.hasOwn(body, field)) input[field] = body[field]
  }

  if (typeof input.testSeries === 'string') input.testSeries = input.testSeries.trim()
  for (const field of ['questionType', 'difficulty', 'status']) {
    if (typeof input[field] === 'string') input[field] = input[field].toLowerCase()
  }
  for (const field of ['questionText', 'readingPassage', 'questionImage', 'correctAnswer', 'modelAnswer', 'explanation', 'solution']) {
    if (typeof input[field] === 'string') input[field] = input[field].trim()
  }
  if (Object.hasOwn(input, 'options')) {
    if (!Array.isArray(input.options)) throw createHttpError(400, 'Options must be an array.')
    input.options = input.options.map((option) => {
      if (!option || typeof option !== 'object' || Array.isArray(option)) {
        throw createHttpError(400, 'Each option must be an object.')
      }
      return {
        text: typeof option.text === 'string' ? option.text.trim() : '',
        image: typeof option.image === 'string' ? option.image.trim() : '',
      }
    })
  }
  if (Object.hasOwn(input, 'correctOptionIndexes')) {
    if (!Array.isArray(input.correctOptionIndexes)) {
      throw createHttpError(400, 'Correct options must be an array.')
    }
    input.correctOptionIndexes = input.correctOptionIndexes.map((index) => {
      if (typeof index === 'string' && /^\d+$/.test(index)) return Number(index)
      if (typeof index !== 'number' || !Number.isInteger(index)) {
        throw createHttpError(400, 'Correct option indexes must be whole numbers.')
      }
      return index
    })
  }
  if (Object.hasOwn(input, 'acceptedAnswers')) {
    if (!Array.isArray(input.acceptedAnswers) || input.acceptedAnswers.some((answer) => typeof answer !== 'string')) {
      throw createHttpError(400, 'Accepted answers must be an array of text values.')
    }
    input.acceptedAnswers = [...new Set(input.acceptedAnswers.map((answer) => answer.trim()).filter(Boolean))]
  }
  for (const field of ['marks', 'negativeMarks']) {
    if (!Object.hasOwn(input, field)) continue
    if (typeof input[field] === 'string' && /^\d+(\.\d{1,2})?$/.test(input[field])) {
      input[field] = Number(input[field])
    } else if (typeof input[field] !== 'number' || !Number.isFinite(input[field])) {
      throw createHttpError(400, 'Marks must be valid numbers with at most two decimal places.')
    }
  }
  if (Object.hasOwn(input, 'manualEvaluation') && typeof input.manualEvaluation !== 'boolean') {
    throw createHttpError(400, 'Manual evaluation must be true or false.')
  }

  return input
}

function getQuestionBody(req) {
  if (!Object.hasOwn(req.body || {}, 'payload')) return req.body
  try {
    return JSON.parse(req.body.payload)
  } catch {
    throw createHttpError(400, 'Question details are invalid.')
  }
}

async function applyQuestionUploads(req, input) {
  const files = req.files || []
  if (!files.length) return []

  const fileByField = new Map()
  for (const file of files) {
    if (!/^questionImage$|^optionImage\d+$/.test(file.fieldname) || fileByField.has(file.fieldname)) {
      throw createHttpError(400, 'Question image fields are invalid.')
    }
    const extension = getVerifiedQuestionImageExtension(file)
    if (!extension) throw createHttpError(400, 'Upload a valid JPG, JPEG, PNG, or WebP image.')
    fileByField.set(file.fieldname, { file, extension })
  }

  const savedUrls = []
  try {
    for (const [field, { file, extension }] of fileByField) {
      const url = await saveQuestionImage(file, extension)
      savedUrls.push(url)
      if (field === 'questionImage') {
        input.questionImage = url
      } else {
        const index = Number(field.slice('optionImage'.length))
        if (!Array.isArray(input.options) || !input.options[index]) {
          throw createHttpError(400, 'An uploaded option image does not match an answer option.')
        }
        input.options[index].image = url
      }
    }
    return savedUrls
  } catch (error) {
    await Promise.all(savedUrls.map((url) => removeQuestionImage(url)))
    throw error
  }
}

function getQuestionImageUrls(question) {
  return [
    question.questionImage,
    ...(question.options || []).map((option) => (typeof option === 'object' ? option.image : '')),
  ].filter(Boolean)
}

async function removeUnreferencedQuestionImages(urls) {
  for (const url of new Set(urls)) {
    const [questionReference, attemptQuestionReference, attemptOptionReference] = await Promise.all([
      Question.exists({ $or: [{ questionImage: url }, { 'options.image': url }] }),
      TestAttempt.exists({ 'questionSnapshots.questionImage': url }),
      TestAttempt.exists({ 'questionSnapshots.options.image': url }),
    ])
    if (!questionReference && !attemptQuestionReference && !attemptOptionReference) {
      await removeQuestionImage(url)
    }
  }
}

async function validateTestSeries(req, testSeriesId) {
  assertValidObjectId(testSeriesId, 'test series')
  if (!await TestSeries.exists(withOwnershipFilter(req, { _id: testSeriesId }))) {
    throw createHttpError(404, 'Selected test series was not found.')
  }
}

async function reserveQuestionSlot(testSeriesId) {
  const series = await TestSeries.findById(testSeriesId).select('difficultyLevel totalQuestions questionCount').lean()
  if (!series) throw createHttpError(404, 'Selected test series was not found.')
  if (!isLevelBasedSeries(series)) return series

  const limit = levelQuestionCounts[series.difficultyLevel]
  if (!canAddQuestion(series, series.questionCount || 0)) {
    throw createHttpError(409, `${series.difficultyLevel} test series can contain at most ${limit} questions.`)
  }
  const reserved = await TestSeries.findOneAndUpdate(
    {
      _id: testSeriesId,
      difficultyLevel: series.difficultyLevel,
      $expr: { $lt: [{ $ifNull: ['$questionCount', 0] }, limit] },
    },
    { $inc: { questionCount: 1 } },
    { new: true },
  ).select('_id')
  if (!reserved) {
    throw createHttpError(409, `${series.difficultyLevel} test series can contain at most ${limit} questions.`)
  }
  return series
}

async function releaseQuestionSlot(testSeriesId) {
  const series = await TestSeries.findById(testSeriesId).select('difficultyLevel').lean()
  if (!isLevelBasedSeries(series)) return
  await TestSeries.updateOne(
    { _id: testSeriesId, questionCount: { $gt: 0 } },
    { $inc: { questionCount: -1 } },
  )
}

async function ensurePublishedSeriesCanRemoveActiveQuestions(testSeriesId, removingCount) {
  const testSeries = await TestSeries.findOne({ _id: testSeriesId })
    .select('status totalQuestions difficultyLevel')
    .lean()
  if (!testSeries || testSeries.status !== 'published') return

  const activeQuestionCount = await Question.countDocuments({ testSeries: testSeriesId, status: 'active' })
  const remainingCount = activeQuestionCount - removingCount
  if (!hasRequiredActiveQuestionCount(testSeries, remainingCount)) {
    throw createHttpError(
      409,
      `This published test series must keep at least ${testSeries.totalQuestions} active question${testSeries.totalQuestions === 1 ? '' : 's'}. Change its status before deactivating or deleting questions.`,
    )
  }
}

function validateQuestion(question) {
  if (!questionTypes.has(question.questionType)) throw createHttpError(400, 'Unsupported question type.')
  if (!hasQuestionPrompt(question)) {
    throw createHttpError(400, 'Provide question text or an image.')
  }
  if (!Number.isFinite(question.marks) || question.marks <= 0) {
    throw createHttpError(400, 'Marks must be greater than zero.')
  }
  if (!Number.isFinite(question.negativeMarks) || question.negativeMarks < 0 || question.negativeMarks > question.marks) {
    throw createHttpError(400, 'Negative marks must be between zero and the question marks.')
  }

  const options = question.options || []
  const correctIndexes = question.correctOptionIndexes || []
  if (question.questionType === 'single_choice' || question.questionType === 'multiple_choice') {
    const minOptions = question.questionType === 'single_choice' ? 4 : 2
    if (!hasCompleteChoiceOptions(options, minOptions)) {
      throw createHttpError(400, `This question type requires ${minOptions === 4 ? 'four' : '2 to 10'} options, each with text or an image.`)
    }
    if (!correctIndexes.length || new Set(correctIndexes).size !== correctIndexes.length
      || correctIndexes.some((index) => index < 0 || index >= options.length)) {
      throw createHttpError(400, 'Choose at least one valid correct option.')
    }
    if (question.questionType === 'single_choice' && correctIndexes.length !== 1) {
      throw createHttpError(400, 'Single-choice questions require exactly one correct option.')
    }
  } else if (question.questionType === 'true_false') {
    if (!['true', 'false'].includes(question.correctAnswer)) {
      throw createHttpError(400, 'Choose True or False as the correct answer.')
    }
  } else if (question.questionType === 'fill_blanks') {
    if (!question.acceptedAnswers?.length) {
      throw createHttpError(400, 'Provide at least one accepted answer.')
    }
  } else if (!question.modelAnswer?.trim()) {
    throw createHttpError(400, 'A model answer is required for written questions.')
  }
}

function normalizeAnswerFields(question) {
  const normalized = {
    options: [],
    correctOptionIndexes: [],
    correctAnswer: '',
    acceptedAnswers: [],
    modelAnswer: '',
    manualEvaluation: false,
  }
  if (question.questionType === 'single_choice' || question.questionType === 'multiple_choice') {
    normalized.options = question.options
    normalized.correctOptionIndexes = question.correctOptionIndexes
  } else if (question.questionType === 'true_false') {
    normalized.correctAnswer = question.correctAnswer
  } else if (question.questionType === 'fill_blanks') {
    normalized.acceptedAnswers = question.acceptedAnswers
  } else {
    normalized.modelAnswer = question.modelAnswer
    normalized.manualEvaluation = question.manualEvaluation
  }
  return normalized
}

async function getTestSeriesFilter(req) {
  if (req.query.testSeries) {
    assertValidObjectId(req.query.testSeries, 'testSeries')
    const testSeries = await TestSeries.findOne(withOwnershipFilter(req, { _id: req.query.testSeries }))
      .select('_id')
      .lean()
    if (!testSeries) throw createHttpError(404, 'Selected test series was not found.')
    return { testSeries: testSeries._id }
  }
  const hierarchyFilter = await resolveHierarchyFilter(req.query, 'question')
  return hierarchyFilter || {}
}

function withAnswers(query) {
  return query.select(adminAnswerFields)
}

export async function listQuestions(req, res) {
  const page = parsePositiveInteger(req.query.page, 1, 1000000)
  const limit = parsePositiveInteger(req.query.limit, 10, 100)
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
  const sortBy = req.query.sortBy || 'createdAt'
  const sortOrder = req.query.sortOrder || 'desc'

  if (search.length > 100) throw createHttpError(400, 'Search must be 100 characters or fewer.')
  if (!allowedSortFields.has(sortBy)) throw createHttpError(400, 'Unsupported sort field.')
  if (!['asc', 'desc'].includes(sortOrder)) throw createHttpError(400, 'Sort order must be asc or desc.')

  const filter = withOwnershipFilter(req, await getTestSeriesFilter(req))
  if (req.query.questionType !== undefined) {
    if (!questionTypes.has(req.query.questionType)) throw createHttpError(400, 'Unsupported question type.')
    filter.questionType = req.query.questionType
  }
  if (req.query.difficulty !== undefined) {
    if (!['easy', 'medium', 'hard'].includes(req.query.difficulty)) {
      throw createHttpError(400, 'Difficulty must be easy, medium, or hard.')
    }
    filter.difficulty = req.query.difficulty
  }
  if (req.query.status !== undefined) {
    if (!['active', 'inactive'].includes(req.query.status)) {
      throw createHttpError(400, 'Status must be active or inactive.')
    }
    filter.status = req.query.status
  }
  if (search) {
    const searchPattern = new RegExp(escapeRegex(search), 'i')
    filter.$or = [{ questionText: searchPattern }]
  }

  const [questions, total] = await Promise.all([
    withAnswers(Question.find(filter))
      .populate(populatedSeries)
      .sort({ [sortBy]: sortOrder === 'asc' ? 1 : -1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Question.countDocuments(filter),
  ])
  return res.status(200).json({
    success: true,
    data: { questions },
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  })
}

export async function getQuestion(req, res) {
  assertValidObjectId(req.params.id, 'question')
  const question = await withAnswers(Question.findOne(withOwnershipFilter(req, { _id: req.params.id })))
    .populate(populatedSeries)
    .lean()
  if (!question) throw createHttpError(404, 'Question not found.')
  return res.status(200).json({ success: true, data: { question } })
}

export async function createQuestion(req, res) {
  const input = getQuestionInput(getQuestionBody(req))
  if (!input.testSeries) throw createHttpError(400, 'Test series is required.')
  await validateTestSeries(req, input.testSeries)
  const uploadedImages = await applyQuestionUploads(req, input)
  let slotReserved = false
  let questionCreated = false
  try {
    validateQuestion(input)
    await reserveQuestionSlot(input.testSeries)
    slotReserved = true
    const question = await Question.create({
      ...input,
      ...normalizeAnswerFields(input),
      ...getCreatorField(req),
    })
    questionCreated = true
    await question.populate(populatedSeries)
    return res.status(201).json({
      success: true,
      message: 'Question created successfully.',
      data: { question },
    })
  } catch (error) {
    if (!questionCreated) {
      if (slotReserved) await releaseQuestionSlot(input.testSeries)
      await Promise.all(uploadedImages.map((url) => removeQuestionImage(url)))
    }
    throw error
  }
}

export async function updateQuestion(req, res) {
  assertValidObjectId(req.params.id, 'question')
  const input = getQuestionInput(getQuestionBody(req))
  if (Object.keys(input).length === 0) {
    throw createHttpError(400, 'Provide at least one question field to update.')
  }

  const existing = await withAnswers(Question.findOne(withOwnershipFilter(req, { _id: req.params.id })))
  if (!existing) throw createHttpError(404, 'Question not found.')
  const current = existing.toObject()
  const effective = { ...current, ...input }
  if (!effective.testSeries) throw createHttpError(400, 'Test series is required.')
  await validateTestSeries(req, effective.testSeries)
  const uploadedImages = await applyQuestionUploads(req, input)
  Object.assign(effective, input)
  const currentSeriesId = current.testSeries.toString()
  const effectiveSeriesId = effective.testSeries.toString()
  let targetSlotReserved = false
  let updateSucceeded = false
  try {
    if (
      current.status === 'active'
      && (effective.status !== 'active' || effectiveSeriesId !== currentSeriesId)
    ) {
      await ensurePublishedSeriesCanRemoveActiveQuestions(currentSeriesId, 1)
    }
    validateQuestion(effective)
    if (effectiveSeriesId !== currentSeriesId) {
      await reserveQuestionSlot(effectiveSeriesId)
      targetSlotReserved = true
    }
    const question = await withAnswers(Question.findOneAndUpdate(
      withOwnershipFilter(req, { _id: req.params.id }),
      { ...input, ...normalizeAnswerFields(effective) },
      { new: true, runValidators: true },
    )).lean()
    if (!question) throw createHttpError(404, 'Question not found.')
    updateSucceeded = true
    await Question.populate(question, populatedSeries)
    if (effectiveSeriesId !== currentSeriesId) await releaseQuestionSlot(currentSeriesId)
    await removeUnreferencedQuestionImages([
      ...getQuestionImageUrls(current),
      ...uploadedImages.filter((url) => !getQuestionImageUrls(question).includes(url)),
    ])
    return res.status(200).json({
      success: true,
      message: 'Question updated successfully.',
      data: { question },
    })
  } catch (error) {
    if (!updateSucceeded) {
      if (targetSlotReserved) await releaseQuestionSlot(effectiveSeriesId)
      await Promise.all(uploadedImages.map((url) => removeQuestionImage(url)))
    }
    throw error
  }
}

export async function duplicateQuestion(req, res) {
  assertValidObjectId(req.params.id, 'question')
  const original = await withAnswers(Question.findOne(withOwnershipFilter(req, { _id: req.params.id }))).lean()
  if (!original) throw createHttpError(404, 'Question not found.')

  await validateTestSeries(req, original.testSeries)
  await reserveQuestionSlot(original.testSeries)
  let duplicateCreated = false
  try {
    const question = await Question.create({
      testSeries: original.testSeries,
      questionType: original.questionType,
      questionText: original.questionText,
      readingPassage: original.readingPassage,
      questionImage: original.questionImage,
      options: original.options,
      correctOptionIndexes: original.correctOptionIndexes,
      correctAnswer: original.correctAnswer,
      acceptedAnswers: original.acceptedAnswers,
      modelAnswer: original.modelAnswer,
      manualEvaluation: original.manualEvaluation,
      marks: original.marks,
      negativeMarks: original.negativeMarks,
      difficulty: original.difficulty,
      explanation: original.explanation,
      solution: original.solution,
      status: 'inactive',
      ...getCreatorField(req),
    })
    duplicateCreated = true
    await question.populate(populatedSeries)
    return res.status(201).json({
      success: true,
      message: 'Question duplicated as inactive. Review it before activation.',
      data: { question },
    })
  } catch (error) {
    if (!duplicateCreated) await releaseQuestionSlot(original.testSeries)
    throw error
  }
}

export async function deleteQuestion(req, res) {
  assertValidObjectId(req.params.id, 'question')
  const question = await Question.findOne(withOwnershipFilter(req, { _id: req.params.id }))
  if (!question) throw createHttpError(404, 'Question not found.')
  await validateTestSeries(req, question.testSeries)

  await assertNoDependentRecords(Question, question._id)
  if (question.status === 'active') {
    await ensurePublishedSeriesCanRemoveActiveQuestions(question.testSeries, 1)
  }
  const imageUrls = getQuestionImageUrls(question)
  await question.deleteOne()
  await releaseQuestionSlot(question.testSeries)
  await removeUnreferencedQuestionImages(imageUrls)
  return res.status(200).json({ success: true, message: 'Question deleted successfully.' })
}

export async function deleteQuestions(req, res) {
  if (!req.body || !Array.isArray(req.body.ids) || req.body.ids.length === 0 || req.body.ids.length > 100) {
    throw createHttpError(400, 'Provide between 1 and 100 question IDs to delete.')
  }
  for (const id of req.body.ids) assertValidObjectId(id, 'question')
  const ids = [...new Set(req.body.ids.map((id) => id.toString()))]
  const questions = await Question.find(withOwnershipFilter(req, { _id: { $in: ids } }))
    .select('_id testSeries status questionImage options')
    .lean()
  if (questions.length !== ids.length) {
    throw createHttpError(404, 'One or more selected questions were not found.')
  }
  await Promise.all([...new Set(questions.map((question) => question.testSeries.toString()))]
    .map((seriesId) => validateTestSeries(req, seriesId)))
  await Promise.all(questions.map((question) => assertNoDependentRecords(Question, question._id)))
  const activeRemovalCounts = new Map()
  for (const question of questions) {
    if (question.status !== 'active') continue
    const seriesId = question.testSeries.toString()
    activeRemovalCounts.set(seriesId, (activeRemovalCounts.get(seriesId) || 0) + 1)
  }
  await Promise.all(
    [...activeRemovalCounts.entries()].map(([seriesId, count]) => (
      ensurePublishedSeriesCanRemoveActiveQuestions(seriesId, count)
    )),
  )
  const result = await Question.deleteMany(withOwnershipFilter(req, { _id: { $in: ids } }))
  const seriesCounts = new Map()
  for (const question of questions) {
    const seriesId = question.testSeries.toString()
    seriesCounts.set(seriesId, (seriesCounts.get(seriesId) || 0) + 1)
  }
  await Promise.all([...seriesCounts.entries()].map(async ([seriesId, count]) => {
    await TestSeries.updateOne(
      { _id: seriesId, questionCount: { $gte: count } },
      { $inc: { questionCount: -count } },
    )
  }))
  await removeUnreferencedQuestionImages(questions.flatMap(getQuestionImageUrls))
  return res.status(200).json({
    success: true,
    message: `${result.deletedCount} question${result.deletedCount === 1 ? '' : 's'} deleted successfully.`,
    data: { deletedCount: result.deletedCount },
  })
}
