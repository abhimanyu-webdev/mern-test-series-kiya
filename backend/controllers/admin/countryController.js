import Country from '../../models/Country.js'
import {
  assertNoDependentRecords,
  assertValidObjectId,
  createHttpError,
  escapeRegex,
  parsePositiveInteger,
} from '../../utils/adminRequest.js'
import { getCreatorField } from '../../utils/adminOwnership.js'

const allowedSortFields = new Set(['name', 'countryCode', 'status', 'createdAt', 'updatedAt'])
const allowedInputFields = [
  'name',
  'countryCode',
  'status',
]

function getCountryInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createHttpError(400, 'Country details must be sent as an object.')
  }

  const input = {}
  for (const field of allowedInputFields) {
    if (Object.hasOwn(body, field)) input[field] = body[field]
  }

  if (typeof input.name === 'string') {
    input.name = input.name.trim()
    input.nameKey = input.name.toLocaleLowerCase('en')
  }
  if (typeof input.countryCode === 'string') {
    input.countryCode = input.countryCode.trim().toUpperCase()
  }
  if (typeof input.status === 'string') input.status = input.status.toLowerCase()

  return input
}

function assertValidId(id) {
  assertValidObjectId(id, 'country')
}

function handleDuplicateCountry(error) {
  if (error.code !== 11000) throw error

  const field = Object.keys(error.keyPattern || {})[0]
  const message = field === 'countryCode'
    ? 'A country with this country code already exists.'
    : 'A country with this name already exists.'
  throw createHttpError(409, message)
}

export async function listCountries(req, res) {
  const page = parsePositiveInteger(req.query.page, 1, 1000000)
  const limit = parsePositiveInteger(req.query.limit, 10, 100)
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
  const sortBy = req.query.sortBy || 'createdAt'
  const sortOrder = req.query.sortOrder || 'desc'

  if (search.length > 100) throw createHttpError(400, 'Search must be 100 characters or fewer.')
  if (!allowedSortFields.has(sortBy)) throw createHttpError(400, 'Unsupported sort field.')
  if (!['asc', 'desc'].includes(sortOrder)) throw createHttpError(400, 'Sort order must be asc or desc.')

  const filter = {}
  if (req.query.status !== undefined) {
    if (!['active', 'inactive'].includes(req.query.status)) {
      throw createHttpError(400, 'Status must be active or inactive.')
    }
    filter.status = req.query.status
  }
  if (search) {
    const searchPattern = new RegExp(escapeRegex(search), 'i')
    filter.$or = [
      { name: searchPattern },
      { countryCode: searchPattern },
    ]
  }

  const [countries, total] = await Promise.all([
    Country.find(filter)
      .sort({ [sortBy]: sortOrder === 'asc' ? 1 : -1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Country.countDocuments(filter),
  ])

  return res.status(200).json({
    success: true,
    data: { countries },
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  })
}

export async function listCountryOptions(req, res) {
  const countries = await Country.find({})
    .select('name countryCode status')
    .sort({ name: 1 })
    .lean()

  return res.status(200).json({ success: true, data: { countries } })
}

export async function getCountry(req, res) {
  assertValidId(req.params.id)
  const country = await Country.findOne({ _id: req.params.id }).lean()
  if (!country) throw createHttpError(404, 'Country not found.')
  return res.status(200).json({ success: true, data: { country } })
}

export async function createCountry(req, res) {
  const input = getCountryInput(req.body)
  if (!input.name || !input.countryCode) {
    throw createHttpError(400, 'Country name and country code are required.')
  }

  try {
    const country = await Country.create({ ...input, ...getCreatorField(req) })
    return res.status(201).json({
      success: true,
      message: 'Country created successfully.',
      data: { country },
    })
  } catch (error) {
    handleDuplicateCountry(error)
    throw error
  }
}

export async function updateCountry(req, res) {
  assertValidId(req.params.id)
  const input = getCountryInput(req.body)
  if (Object.keys(input).length === 0) {
    throw createHttpError(400, 'Provide at least one country field to update.')
  }
  if (Object.hasOwn(input, 'name') && !input.name) {
    throw createHttpError(400, 'Country name is required.')
  }
  if (Object.hasOwn(input, 'countryCode') && !input.countryCode) {
    throw createHttpError(400, 'Country code is required.')
  }

  try {
    const country = await Country.findOneAndUpdate({ _id: req.params.id }, input, {
      new: true,
      runValidators: true,
    }).lean()
    if (!country) throw createHttpError(404, 'Country not found.')
    return res.status(200).json({
      success: true,
      message: 'Country updated successfully.',
      data: { country },
    })
  } catch (error) {
    handleDuplicateCountry(error)
    throw error
  }
}

export async function deleteCountry(req, res) {
  assertValidId(req.params.id)
  const country = await Country.findOne({ _id: req.params.id })
  if (!country) throw createHttpError(404, 'Country not found.')

  await assertNoDependentRecords(Country, country._id)
  await country.deleteOne()
  return res.status(200).json({ success: true, message: 'Country deleted successfully.' })
}
