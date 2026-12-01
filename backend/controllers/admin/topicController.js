import Subject from '../../models/Subject.js'
import TestTopic from '../../models/TestTopic.js'
import {
  assertNoDependentRecords,
  assertValidObjectId,
  createHttpError,
  escapeRegex,
  parsePositiveInteger,
} from '../../utils/adminRequest.js'
import { resolveHierarchyFilter } from '../../utils/adminHierarchy.js'
import { getCreatorField } from '../../utils/adminOwnership.js'

const allowedSortFields = new Set(['name', 'code', 'sortOrder', 'createdAt'])
const allowedInputFields = ['subject', 'parentTopic', 'name', 'code', 'sortOrder', 'difficulty', 'status']
const answerHierarchy = {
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
}

function getTopicInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createHttpError(400, 'Test topic details must be sent as an object.')
  }

  const input = {}
  for (const field of allowedInputFields) {
    if (Object.hasOwn(body, field)) input[field] = body[field]
  }

  if (typeof input.subject === 'string') input.subject = input.subject.trim()
  if (typeof input.parentTopic === 'string') {
    input.parentTopic = input.parentTopic.trim() || null
  }
  if (typeof input.name === 'string') {
    input.name = input.name.trim()
    input.nameKey = input.name.toLocaleLowerCase('en')
  }
  if (typeof input.code === 'string') input.code = input.code.trim().toUpperCase()
  if (Object.hasOwn(input, 'sortOrder')) {
    if (input.sortOrder === '') {
      input.sortOrder = 0
    } else if (typeof input.sortOrder === 'string' && /^\d+$/.test(input.sortOrder)) {
      input.sortOrder = Number(input.sortOrder)
    } else if (typeof input.sortOrder !== 'number' || !Number.isInteger(input.sortOrder)) {
      throw createHttpError(400, 'Display order must be a whole number.')
    }
  }
  if (typeof input.difficulty === 'string') input.difficulty = input.difficulty.toLowerCase()
  if (typeof input.status === 'string') input.status = input.status.toLowerCase()

  return input
}

async function validateTopicParents(input, topicId) {
  assertValidObjectId(input.subject, 'subject')
  if (!await Subject.exists({ _id: input.subject })) {
    throw createHttpError(404, 'Selected subject was not found.')
  }
  if (!input.parentTopic) return

  assertValidObjectId(input.parentTopic, 'parent topic')
  let parent = await TestTopic.findOne({ _id: input.parentTopic }).select('subject parentTopic').lean()
  if (!parent) throw createHttpError(404, 'Selected parent topic was not found.')
  if (parent.subject.toString() !== input.subject.toString()) {
    throw createHttpError(400, 'The parent topic must belong to the selected subject.')
  }

  const visited = new Set()
  while (parent) {
    const parentId = parent._id.toString()
    if (topicId && parentId === topicId.toString()) {
      throw createHttpError(400, 'A topic cannot be its own parent or a descendant of itself.')
    }
    if (visited.has(parentId)) {
      throw createHttpError(409, 'The selected parent topic has a circular hierarchy.')
    }
    visited.add(parentId)
    if (!parent.parentTopic) break
    parent = await TestTopic.findOne({ _id: parent.parentTopic }).select('subject parentTopic').lean()
    if (!parent) throw createHttpError(409, 'The selected parent topic has a missing parent record.')
  }
}

function handleDuplicateTopic(error) {
  if (error.code !== 11000) throw error
  const field = Object.keys(error.keyPattern || {})[0]
  const message = field === 'code'
    ? 'A topic with this code already exists in the selected subject.'
    : 'A topic with this name already exists in the selected subject.'
  throw createHttpError(409, message)
}

async function generateTopicCode(subject, name) {
  const base = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32)
    .replace(/-+$/g, '') || 'TOPIC'

  let code = base
  let suffix = 2
  while (await TestTopic.exists({ subject, code })) {
    const suffixText = `-${suffix}`
    code = `${base.slice(0, 32 - suffixText.length).replace(/-+$/g, '')}${suffixText}`
    suffix += 1
  }
  return code
}

export async function listTopicOptions(req, res) {
  assertValidObjectId(req.query.subject, 'subject')
  if (!await Subject.exists({ _id: req.query.subject })) {
    throw createHttpError(404, 'Selected subject was not found.')
  }

  const topics = await TestTopic.find({ subject: req.query.subject })
    .select('name code parentTopic sortOrder difficulty status')
    .sort({ sortOrder: 1, name: 1 })
    .lean()
  return res.status(200).json({ success: true, data: { topics } })
}

export async function listTopics(req, res) {
  const page = parsePositiveInteger(req.query.page, 1, 1000000)
  const limit = parsePositiveInteger(req.query.limit, 10, 100)
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
  const sortBy = req.query.sortBy || 'sortOrder'
  const sortOrder = req.query.sortOrder || 'asc'

  if (search.length > 100) throw createHttpError(400, 'Search must be 100 characters or fewer.')
  if (!allowedSortFields.has(sortBy)) throw createHttpError(400, 'Unsupported sort field.')
  if (!['asc', 'desc'].includes(sortOrder)) throw createHttpError(400, 'Sort order must be asc or desc.')

  const filter = await resolveHierarchyFilter(req.query, 'topic') || {}
  if (req.query.status !== undefined) {
    if (!['active', 'inactive'].includes(req.query.status)) {
      throw createHttpError(400, 'Status must be active or inactive.')
    }
    filter.status = req.query.status
  }
  if (req.query.difficulty !== undefined) {
    if (!['easy', 'medium', 'hard'].includes(req.query.difficulty)) {
      throw createHttpError(400, 'Difficulty must be easy, medium, or hard.')
    }
    filter.difficulty = req.query.difficulty
  }
  if (search) {
    const searchPattern = new RegExp(escapeRegex(search), 'i')
    filter.$or = [{ name: searchPattern }, { code: searchPattern }]
  }

  const [topics, total] = await Promise.all([
    TestTopic.find(filter)
      .populate(answerHierarchy)
      .populate('parentTopic', 'name code')
      .sort({ [sortBy]: sortOrder === 'asc' ? 1 : -1, name: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    TestTopic.countDocuments(filter),
  ])
  return res.status(200).json({
    success: true,
    data: { topics },
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  })
}

export async function getTopic(req, res) {
  assertValidObjectId(req.params.id, 'topic')
  const topic = await TestTopic.findOne({ _id: req.params.id })
    .populate(answerHierarchy)
    .populate('parentTopic', 'name code')
    .lean()
  if (!topic) throw createHttpError(404, 'Test topic not found.')
  return res.status(200).json({ success: true, data: { topic } })
}

export async function createTopic(req, res) {
  const input = getTopicInput(req.body)
  if (!input.subject || !input.name) {
    throw createHttpError(400, 'Subject and topic name are required.')
  }
  if (!input.code) input.code = await generateTopicCode(input.subject, input.name)
  await validateTopicParents(input)

  try {
    const topic = await TestTopic.create({ ...input, ...getCreatorField(req) })
    await topic.populate(answerHierarchy)
    await topic.populate('parentTopic', 'name code')
    return res.status(201).json({
      success: true,
      message: 'Test topic created successfully.',
      data: { topic },
    })
  } catch (error) {
    handleDuplicateTopic(error)
    throw error
  }
}

export async function updateTopic(req, res) {
  assertValidObjectId(req.params.id, 'topic')
  const input = getTopicInput(req.body)
  if (Object.keys(input).length === 0) {
    throw createHttpError(400, 'Provide at least one test topic field to update.')
  }
  if (Object.hasOwn(input, 'name') && !input.name) {
    throw createHttpError(400, 'Topic name is required.')
  }
  if (Object.hasOwn(input, 'code') && !input.code) {
    throw createHttpError(400, 'Topic code is required.')
  }

  const existing = await TestTopic.findById(req.params.id).select('subject parentTopic')
  if (!existing) throw createHttpError(404, 'Test topic not found.')
  const parentInput = {
    subject: Object.hasOwn(input, 'subject') ? input.subject : existing.subject.toString(),
    parentTopic: Object.hasOwn(input, 'parentTopic') ? input.parentTopic : existing.parentTopic?.toString(),
  }
  await validateTopicParents(parentInput, existing._id)

  try {
    const topic = await TestTopic.findOneAndUpdate(
      { _id: req.params.id },
      input,
      {
        new: true,
        runValidators: true,
      },
    )
      .populate(answerHierarchy)
      .populate('parentTopic', 'name code')
      .lean()
    return res.status(200).json({
      success: true,
      message: 'Test topic updated successfully.',
      data: { topic },
    })
  } catch (error) {
    handleDuplicateTopic(error)
    throw error
  }
}

export async function deleteTopic(req, res) {
  assertValidObjectId(req.params.id, 'topic')
  const topic = await TestTopic.findOne({ _id: req.params.id })
  if (!topic) throw createHttpError(404, 'Test topic not found.')
  if (await TestTopic.exists({ parentTopic: topic._id })) {
    throw createHttpError(409, 'Cannot delete this topic while subtopics depend on it.')
  }

  await assertNoDependentRecords(TestTopic, topic._id)
  await topic.deleteOne()
  return res.status(200).json({ success: true, message: 'Test topic deleted successfully.' })
}
