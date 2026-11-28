import Country from '../../models/Country.js'
import Curriculum from '../../models/Curriculum.js'
import Grade from '../../models/Grade.js'
import Subject from '../../models/Subject.js'
import {
  assertNoDependentRecords,
  assertValidObjectId,
  createHttpError,
  escapeRegex,
  parsePositiveInteger,
} from '../../utils/adminRequest.js'
import { getCreatorField } from '../../utils/adminOwnership.js'

const allowedSortFields = new Set(['name', 'sortOrder', 'createdAt', 'updatedAt'])
const allowedInputFields = ['curriculum', 'name', 'sortOrder', 'status']
const populatedCurriculum = {
  path: 'curriculum',
  select: 'name sortOrder grade',
  populate: {
    path: 'grade',
    select: 'name sortOrder country',
    populate: { path: 'country', select: 'name countryCode' },
  },
}

function getSubjectInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createHttpError(400, 'Subject details must be sent as an object.')
  }

  const input = {}
  for (const field of allowedInputFields) {
    if (Object.hasOwn(body, field)) input[field] = body[field]
  }

  if (typeof input.curriculum === 'string') input.curriculum = input.curriculum.trim()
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

async function validateCurriculum(curriculumId) {
  assertValidObjectId(curriculumId, 'curriculum')
  if (!await Curriculum.exists({ _id: curriculumId })) {
    throw createHttpError(404, 'Selected curriculum was not found.')
  }
}

function handleDuplicateSubject(error) {
  if (error.code !== 11000) throw error
  throw createHttpError(409, 'A subject with this name already exists in the selected curriculum.')
}

export async function listSubjectCurriculumOptions(req, res) {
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

export async function listSubjectOptions(req, res) {
  assertValidObjectId(req.query.curriculum, 'curriculum')
  if (!await Curriculum.exists({ _id: req.query.curriculum })) {
    throw createHttpError(404, 'Selected curriculum was not found.')
  }

  const subjects = await Subject.find({ curriculum: req.query.curriculum })
    .select('name sortOrder status')
    .sort({ sortOrder: 1, name: 1 })
    .lean()

  return res.status(200).json({ success: true, data: { subjects } })
}

export async function listSubjects(req, res) {
  const page = parsePositiveInteger(req.query.page, 1, 1000000)
  const limit = parsePositiveInteger(req.query.limit, 10, 100)
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
  const sortBy = req.query.sortBy || 'sortOrder'
  const sortOrder = req.query.sortOrder || 'asc'

  if (search.length > 100) throw createHttpError(400, 'Search must be 100 characters or fewer.')
  if (!allowedSortFields.has(sortBy)) throw createHttpError(400, 'Unsupported sort field.')
  if (!['asc', 'desc'].includes(sortOrder)) throw createHttpError(400, 'Sort order must be asc or desc.')

  const filter = {}
  let selectedCurriculum
  let selectedGrade
  if (req.query.curriculum !== undefined) {
    assertValidObjectId(req.query.curriculum, 'curriculum')
    selectedCurriculum = await Curriculum.findOne({ _id: req.query.curriculum })
      .select('grade')
      .lean()
    if (!selectedCurriculum) throw createHttpError(404, 'Selected curriculum was not found.')
    filter.curriculum = selectedCurriculum._id
  }
  if (req.query.grade !== undefined) {
    assertValidObjectId(req.query.grade, 'grade')
    selectedGrade = await Grade.findOne({ _id: req.query.grade })
      .select('country')
      .lean()
    if (!selectedGrade) throw createHttpError(404, 'Selected grade was not found.')
    if (selectedCurriculum && selectedCurriculum.grade.toString() !== selectedGrade._id.toString()) {
      throw createHttpError(400, 'The selected curriculum does not belong to this grade.')
    }
    if (!selectedCurriculum) {
      filter.curriculum = {
        $in: await Curriculum.distinct('_id', { grade: selectedGrade._id }),
      }
    }
  }
  if (req.query.country !== undefined) {
    assertValidObjectId(req.query.country, 'country')
    if (!await Country.exists({ _id: req.query.country })) {
      throw createHttpError(404, 'Selected country was not found.')
    }
    if (!selectedGrade && selectedCurriculum) {
      selectedGrade = await Grade.findOne({ _id: selectedCurriculum.grade })
        .select('country')
        .lean()
    }
    if (selectedGrade && selectedGrade.country.toString() !== req.query.country) {
      throw createHttpError(400, 'The selected grade does not belong to this country.')
    }
    if (!selectedGrade && !selectedCurriculum) {
      const gradeIds = await Grade.distinct('_id', { country: req.query.country })
      filter.curriculum = {
        $in: await Curriculum.distinct('_id', { grade: { $in: gradeIds } }),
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

  const [subjects, total] = await Promise.all([
    Subject.find(filter)
      .populate(populatedCurriculum)
      .sort({ [sortBy]: sortOrder === 'asc' ? 1 : -1, name: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Subject.countDocuments(filter),
  ])

  return res.status(200).json({
    success: true,
    data: { subjects },
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  })
}

export async function getSubject(req, res) {
  assertValidObjectId(req.params.id, 'subject')
  const subject = await Subject.findOne({ _id: req.params.id })
    .populate(populatedCurriculum)
    .lean()
  if (!subject) throw createHttpError(404, 'Subject not found.')
  return res.status(200).json({ success: true, data: { subject } })
}

export async function createSubject(req, res) {
  const input = getSubjectInput(req.body)
  if (!input.curriculum || !input.name) {
    throw createHttpError(400, 'Curriculum and subject name are required.')
  }
  await validateCurriculum(input.curriculum)

  try {
    const subject = await Subject.create({ ...input, ...getCreatorField(req) })
    await subject.populate(populatedCurriculum)
    return res.status(201).json({
      success: true,
      message: 'Subject created successfully.',
      data: { subject },
    })
  } catch (error) {
    handleDuplicateSubject(error)
    throw error
  }
}

export async function updateSubject(req, res) {
  assertValidObjectId(req.params.id, 'subject')
  const input = getSubjectInput(req.body)
  if (Object.keys(input).length === 0) {
    throw createHttpError(400, 'Provide at least one subject field to update.')
  }
  if (Object.hasOwn(input, 'curriculum')) {
    if (!input.curriculum) throw createHttpError(400, 'Curriculum is required.')
    await validateCurriculum(input.curriculum)
  }
  if (Object.hasOwn(input, 'name') && !input.name) {
    throw createHttpError(400, 'Subject name is required.')
  }

  try {
    const subject = await Subject.findOneAndUpdate({ _id: req.params.id }, input, {
      new: true,
      runValidators: true,
    })
      .populate(populatedCurriculum)
      .lean()
    if (!subject) throw createHttpError(404, 'Subject not found.')
    return res.status(200).json({
      success: true,
      message: 'Subject updated successfully.',
      data: { subject },
    })
  } catch (error) {
    handleDuplicateSubject(error)
    throw error
  }
}

export async function deleteSubject(req, res) {
  assertValidObjectId(req.params.id, 'subject')
  const subject = await Subject.findOne({ _id: req.params.id })
  if (!subject) throw createHttpError(404, 'Subject not found.')

  await assertNoDependentRecords(Subject, subject._id)
  await subject.deleteOne()
  return res.status(200).json({ success: true, message: 'Subject deleted successfully.' })
}
