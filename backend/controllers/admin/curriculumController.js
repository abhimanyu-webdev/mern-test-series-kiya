import Country from '../../models/Country.js'
import Curriculum from '../../models/Curriculum.js'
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
const allowedInputFields = ['grade', 'name', 'sortOrder', 'status']
const populatedGrade = {
  path: 'grade',
  select: 'name sortOrder country',
  populate: { path: 'country', select: 'name countryCode' },
}

function getCurriculumInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createHttpError(400, 'Curriculum details must be sent as an object.')
  }

  const input = {}
  for (const field of allowedInputFields) {
    if (Object.hasOwn(body, field)) input[field] = body[field]
  }

  if (typeof input.grade === 'string') input.grade = input.grade.trim()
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
      throw createHttpError(400, 'Display order must be a whole number.')
    }
  }
  if (typeof input.status === 'string') input.status = input.status.toLowerCase()

  return input
}

async function validateGrade(gradeId) {
  assertValidObjectId(gradeId, 'grade')
  if (!await Grade.exists({ _id: gradeId })) {
    throw createHttpError(404, 'Selected grade was not found.')
  }
}

function handleDuplicateCurriculum(error) {
  if (error.code !== 11000) throw error
  throw createHttpError(409, 'A curriculum with this name already exists in the selected grade.')
}

export async function listCurriculums(req, res) {
  const page = parsePositiveInteger(req.query.page, 1, 1000000)
  const limit = parsePositiveInteger(req.query.limit, 10, 100)
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
  const sortBy = req.query.sortBy || 'sortOrder'
  const sortOrder = req.query.sortOrder || 'asc'

  if (search.length > 100) throw createHttpError(400, 'Search must be 100 characters or fewer.')
  if (!allowedSortFields.has(sortBy)) throw createHttpError(400, 'Unsupported sort field.')
  if (!['asc', 'desc'].includes(sortOrder)) throw createHttpError(400, 'Sort order must be asc or desc.')

  const filter = {}
  let selectedGrade
  if (req.query.grade !== undefined) {
    assertValidObjectId(req.query.grade, 'grade')
    selectedGrade = await Grade.findOne({ _id: req.query.grade }).select('country').lean()
    if (!selectedGrade) throw createHttpError(404, 'Selected grade was not found.')
    filter.grade = selectedGrade._id
  }
  if (req.query.country !== undefined) {
    assertValidObjectId(req.query.country, 'country')
    if (!await Country.exists({ _id: req.query.country })) {
      throw createHttpError(404, 'Selected country was not found.')
    }
    if (selectedGrade && selectedGrade.country.toString() !== req.query.country) {
      throw createHttpError(400, 'The selected grade does not belong to this country.')
    }
    if (!selectedGrade) {
      filter.grade = {
        $in: await Grade.distinct('_id', { country: req.query.country }),
      }
    }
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

  const [curriculums, total] = await Promise.all([
    Curriculum.find(filter)
      .populate(populatedGrade)
      .sort({ [sortBy]: sortOrder === 'asc' ? 1 : -1, name: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Curriculum.countDocuments(filter),
  ])

  return res.status(200).json({
    success: true,
    data: { curriculums },
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  })
}

export async function listCurriculumOptions(req, res) {
  assertValidObjectId(req.query.grade, 'grade')
  if (!await Grade.exists({ _id: req.query.grade })) {
    throw createHttpError(404, 'Selected grade was not found.')
  }

  const curriculums = await Curriculum.find({ grade: req.query.grade })
    .select('name sortOrder status')
    .sort({ sortOrder: 1, name: 1 })
    .lean()

  return res.status(200).json({ success: true, data: { curriculums } })
}

export async function getCurriculum(req, res) {
  assertValidObjectId(req.params.id, 'curriculum')
  const curriculum = await Curriculum.findOne({ _id: req.params.id })
    .populate(populatedGrade)
    .lean()
  if (!curriculum) throw createHttpError(404, 'Curriculum not found.')
  return res.status(200).json({ success: true, data: { curriculum } })
}

export async function createCurriculum(req, res) {
  const input = getCurriculumInput(req.body)
  if (!input.grade || !input.name) {
    throw createHttpError(400, 'Grade and curriculum name are required.')
  }
  await validateGrade(input.grade)

  try {
    const curriculum = await Curriculum.create({ ...input, ...getCreatorField(req) })
    await curriculum.populate(populatedGrade)
    return res.status(201).json({
      success: true,
      message: 'Curriculum created successfully.',
      data: { curriculum },
    })
  } catch (error) {
    handleDuplicateCurriculum(error)
    throw error
  }
}

export async function updateCurriculum(req, res) {
  assertValidObjectId(req.params.id, 'curriculum')
  const input = getCurriculumInput(req.body)
  if (Object.keys(input).length === 0) {
    throw createHttpError(400, 'Provide at least one curriculum field to update.')
  }
  if (Object.hasOwn(input, 'grade')) {
    if (!input.grade) throw createHttpError(400, 'Grade is required.')
    await validateGrade(input.grade)
  }
  if (Object.hasOwn(input, 'name') && !input.name) {
    throw createHttpError(400, 'Curriculum name is required.')
  }

  try {
    const curriculum = await Curriculum.findOneAndUpdate({ _id: req.params.id }, input, {
      new: true,
      runValidators: true,
    })
      .populate(populatedGrade)
      .lean()
    if (!curriculum) throw createHttpError(404, 'Curriculum not found.')
    return res.status(200).json({
      success: true,
      message: 'Curriculum updated successfully.',
      data: { curriculum },
    })
  } catch (error) {
    handleDuplicateCurriculum(error)
    throw error
  }
}

export async function deleteCurriculum(req, res) {
  assertValidObjectId(req.params.id, 'curriculum')
  const curriculum = await Curriculum.findOne({ _id: req.params.id })
  if (!curriculum) throw createHttpError(404, 'Curriculum not found.')

  await assertNoDependentRecords(Curriculum, curriculum._id)
  await curriculum.deleteOne()
  return res.status(200).json({ success: true, message: 'Curriculum deleted successfully.' })
}
