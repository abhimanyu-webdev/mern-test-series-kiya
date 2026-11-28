import Country from '../../models/Country.js'
import Grade from '../../models/Grade.js'
import {
  assertNoDependentRecords,
  assertValidObjectId,
  createHttpError,
  escapeRegex,
  parsePositiveInteger,
} from '../../utils/adminRequest.js'
import { getCreatorField } from '../../utils/adminOwnership.js'

const allowedSortFields = new Set(['name', 'sortOrder', 'createdAt', 'updatedAt'])
const allowedInputFields = ['country', 'name', 'sortOrder', 'status']
const populatedCountry = 'name countryCode status'

function getGradeInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createHttpError(400, 'Grade details must be sent as an object.')
  }

  const input = {}
  for (const field of allowedInputFields) {
    if (Object.hasOwn(body, field)) input[field] = body[field]
  }

  if (typeof input.country === 'string') input.country = input.country.trim()
  if (typeof input.name === 'string') {
    input.name = input.name.trim()
    input.nameKey = input.name.toLocaleLowerCase('en')
  }
  if (Object.hasOwn(input, 'sortOrder')) {
    if (input.sortOrder === '') {
      input.sortOrder = 0
    } else if (typeof input.sortOrder === 'string' && /^\d+$/.test(input.sortOrder)) {
      input.sortOrder = Number(input.sortOrder)
    } else if (typeof input.sortOrder !== 'number' || !Number.isInteger(input.sortOrder)) {
      throw createHttpError(400, 'Grade number / display order must be a whole number.')
    }
  }
  if (typeof input.status === 'string') input.status = input.status.toLowerCase()

  return input
}

async function validateCountry(countryId) {
  assertValidObjectId(countryId, 'country')
  if (!await Country.exists({ _id: countryId })) {
    throw createHttpError(404, 'Selected country was not found.')
  }
}

function handleDuplicateGrade(error) {
  if (error.code !== 11000) throw error
  throw createHttpError(409, 'A grade with this name already exists in the selected country.')
}

export async function listGrades(req, res) {
  const page = parsePositiveInteger(req.query.page, 1, 1000000)
  const limit = parsePositiveInteger(req.query.limit, 10, 100)
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
  const sortBy = req.query.sortBy || 'sortOrder'
  const sortOrder = req.query.sortOrder || 'asc'

  if (search.length > 100) throw createHttpError(400, 'Search must be 100 characters or fewer.')
  if (!allowedSortFields.has(sortBy)) throw createHttpError(400, 'Unsupported sort field.')
  if (!['asc', 'desc'].includes(sortOrder)) throw createHttpError(400, 'Sort order must be asc or desc.')

  const filter = {}
  if (req.query.country !== undefined) {
    assertValidObjectId(req.query.country, 'country')
    if (!await Country.exists({ _id: req.query.country })) {
      throw createHttpError(404, 'Selected country was not found.')
    }
    filter.country = req.query.country
  }
  if (req.query.status !== undefined) {
    if (!['active', 'inactive'].includes(req.query.status)) {
      throw createHttpError(400, 'Status must be active or inactive.')
    }
    filter.status = req.query.status
  }
  if (search) {
    const searchPattern = new RegExp(escapeRegex(search), 'i')
    filter.$or = [{ name: searchPattern }]
  }

  const [grades, total] = await Promise.all([
    Grade.find(filter)
      .populate('country', populatedCountry)
      .sort({ [sortBy]: sortOrder === 'asc' ? 1 : -1, name: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Grade.countDocuments(filter),
  ])

  return res.status(200).json({
    success: true,
    data: { grades },
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  })
}

export async function listGradeOptions(req, res) {
  assertValidObjectId(req.query.country, 'country')
  if (!await Country.exists({ _id: req.query.country })) {
    throw createHttpError(404, 'Selected country was not found.')
  }

  const grades = await Grade.find({ country: req.query.country })
    .select('name sortOrder status')
    .sort({ sortOrder: 1, name: 1 })
    .lean()

  return res.status(200).json({ success: true, data: { grades } })
}

export async function getGrade(req, res) {
  assertValidObjectId(req.params.id, 'grade')
  const grade = await Grade.findOne({ _id: req.params.id })
    .populate('country', populatedCountry)
    .lean()
  if (!grade) throw createHttpError(404, 'Grade not found.')
  return res.status(200).json({ success: true, data: { grade } })
}

export async function createGrade(req, res) {
  const input = getGradeInput(req.body)
  if (!input.country || !input.name) {
    throw createHttpError(400, 'Country and grade name are required.')
  }
  await validateCountry(input.country)

  try {
    const grade = await Grade.create({ ...input, ...getCreatorField(req) })
    await grade.populate('country', populatedCountry)
    return res.status(201).json({
      success: true,
      message: 'Grade created successfully.',
      data: { grade },
    })
  } catch (error) {
    handleDuplicateGrade(error)
    throw error
  }
}

export async function updateGrade(req, res) {
  assertValidObjectId(req.params.id, 'grade')
  const input = getGradeInput(req.body)
  if (Object.keys(input).length === 0) {
    throw createHttpError(400, 'Provide at least one grade field to update.')
  }
  if (Object.hasOwn(input, 'country')) {
    if (!input.country) throw createHttpError(400, 'Country is required.')
    await validateCountry(input.country)
  }
  if (Object.hasOwn(input, 'name') && !input.name) {
    throw createHttpError(400, 'Grade name is required.')
  }

  try {
    const grade = await Grade.findOneAndUpdate({ _id: req.params.id }, input, {
      new: true,
      runValidators: true,
    })
      .populate('country', populatedCountry)
      .lean()
    if (!grade) throw createHttpError(404, 'Grade not found.')
    return res.status(200).json({
      success: true,
      message: 'Grade updated successfully.',
      data: { grade },
    })
  } catch (error) {
    handleDuplicateGrade(error)
    throw error
  }
}

export async function deleteGrade(req, res) {
  assertValidObjectId(req.params.id, 'grade')
  const grade = await Grade.findOne({ _id: req.params.id })
  if (!grade) throw createHttpError(404, 'Grade not found.')

  await assertNoDependentRecords(Grade, grade._id)
  await grade.deleteOne()
  return res.status(200).json({ success: true, message: 'Grade deleted successfully.' })
}
