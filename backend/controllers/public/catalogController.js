import mongoose from 'mongoose'
import Country from '../../models/Country.js'
import Curriculum from '../../models/Curriculum.js'
import Grade from '../../models/Grade.js'
import Subject from '../../models/Subject.js'
import TestSeries from '../../models/TestSeries.js'
import TestTopic from '../../models/TestTopic.js'
import { createHttpError, escapeRegex, parsePositiveInteger } from '../../utils/adminRequest.js'

const categoryFields = {
  countryId: 'country._id',
  gradeId: 'grade._id',
  curriculumId: 'curriculum._id',
  subjectId: 'subject._id',
  topicId: 'topic._id',
  testSeriesId: '_id',
}

function categoryFacet(name, fields, parents = {}) {
  return [
    {
      $group: {
        _id: `$${name}._id`,
        ...Object.fromEntries(fields.map((field) => [field, { $first: `$${name}.${field}` }])),
        ...Object.fromEntries(Object.entries(parents).map(([field, path]) => [field, { $first: `$${path}` }])),
        testCount: { $sum: 1 },
      },
    },
    {
      $project: {
        _id: 0,
        id: { $toString: '$_id' },
        ...Object.fromEntries(fields.map((field) => [field, 1])),
        ...Object.fromEntries(Object.keys(parents).map((field) => [field, { $toString: `$${field}` }])),
        testCount: 1,
      },
    },
    { $sort: { name: 1 } },
  ]
}

function parseCatalogFilters(query) {
  const filters = {}
  for (const [parameter, path] of Object.entries(categoryFields)) {
    const value = query[parameter]
    if (value === undefined) continue
    if (typeof value !== 'string' || !mongoose.isObjectIdOrHexString(value)) {
      throw createHttpError(400, `${parameter} must be a valid ID.`)
    }
    filters[path] = new mongoose.Types.ObjectId(value)
  }
  return filters
}

function getTestCounts(categories) {
  return new Map(categories.map((category) => [category.id, category.testCount]))
}

function referenceId(reference) {
  return reference?._id?.toString() || reference?.toString()
}

function mapCategories(records, counts, parent = null, extraFields = [], getContextLabel = () => '') {
  return records.map((record) => ({
    id: record._id.toString(),
    name: record.name,
    displayName: [record.name, getContextLabel(record)].filter(Boolean).join(' — '),
    ...Object.fromEntries(extraFields.map((field) => [field, record[field]])),
    ...(parent ? { [parent.output]: referenceId(record[parent.field]) } : {}),
    testCount: counts.get(record._id.toString()) || 0,
  }))
}

export async function listPublicCatalog(req, res) {
  const page = parsePositiveInteger(req.query.page, 1, 1000000)
  const limit = parsePositiveInteger(req.query.limit, 12, 24)
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
  if (search.length > 100) throw createHttpError(400, 'Search must be 100 characters or fewer.')

  const matchFilters = parseCatalogFilters(req.query)
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i')
    matchFilters.$or = [
      { title: pattern },
      { code: pattern },
      { 'topic.name': pattern },
      { 'subject.name': pattern },
    ]
  }

  const now = new Date()
  const pipeline = [
    {
      $match: {
        status: 'published',
        $and: [
          { $or: [{ startDate: null }, { startDate: { $lte: now } }] },
          { $or: [{ endDate: null }, { endDate: { $gte: now } }] },
        ],
      },
    },
    { $lookup: { from: TestTopic.collection.name, localField: 'topic', foreignField: '_id', as: 'topic' } },
    { $unwind: '$topic' },
    { $match: { 'topic.status': 'active' } },
    { $lookup: { from: Subject.collection.name, localField: 'topic.subject', foreignField: '_id', as: 'subject' } },
    { $unwind: '$subject' },
    { $match: { 'subject.status': 'active' } },
    { $lookup: { from: Curriculum.collection.name, localField: 'subject.curriculum', foreignField: '_id', as: 'curriculum' } },
    { $unwind: '$curriculum' },
    { $match: { 'curriculum.status': 'active' } },
    { $lookup: { from: Grade.collection.name, localField: 'curriculum.grade', foreignField: '_id', as: 'grade' } },
    { $unwind: '$grade' },
    { $match: { 'grade.status': 'active' } },
    { $lookup: { from: Country.collection.name, localField: 'grade.country', foreignField: '_id', as: 'country' } },
    { $unwind: '$country' },
    { $match: { 'country.status': 'active' } },
    {
      $facet: {
        testSeries: [
          ...(Object.keys(matchFilters).length ? [{ $match: matchFilters }] : []),
          { $sort: { title: 1, _id: 1 } },
          { $skip: (page - 1) * limit },
          { $limit: limit },
          {
            $project: {
              _id: { $toString: '$_id' },
              title: 1,
              code: 1,
              description: 1,
              testType: 1,
              difficulty: 1,
              totalQuestions: 1,
              totalMarks: 1,
              passingMarks: 1,
              durationMinutes: 1,
              topic: { id: { $toString: '$topic._id' }, name: '$topic.name', code: '$topic.code' },
              subject: { id: { $toString: '$subject._id' }, name: '$subject.name' },
              curriculum: { id: { $toString: '$curriculum._id' }, name: '$curriculum.name' },
              grade: { id: { $toString: '$grade._id' }, name: '$grade.name' },
              country: {
                id: { $toString: '$country._id' },
                name: '$country.name',
                countryCode: '$country.countryCode',
              },
            },
          },
        ],
        total: [
          ...(Object.keys(matchFilters).length ? [{ $match: matchFilters }] : []),
          { $count: 'value' },
        ],
        countries: categoryFacet('country', ['name', 'countryCode']),
        grades: categoryFacet('grade', ['name'], { countryId: 'country._id' }),
        curriculums: categoryFacet('curriculum', ['name'], { gradeId: 'grade._id' }),
        subjects: categoryFacet('subject', ['name'], { curriculumId: 'curriculum._id' }),
        topics: categoryFacet('topic', ['name', 'code'], { subjectId: 'subject._id' }),
      },
    },
  ]

  const [catalog = {}] = await TestSeries.aggregate(pipeline)
  const [countryRecords, gradeRecords, curriculumRecords, subjectRecords, topicRecords] = await Promise.all([
    Country.find({ status: 'active' }).select('name countryCode').sort({ name: 1, _id: 1 }).lean(),
    Grade.find({ status: 'active' }).select('name country').populate('country', 'name').sort({ name: 1, _id: 1 }).lean(),
    Curriculum.find({ status: 'active' }).select('name grade').populate({
      path: 'grade',
      select: 'name country',
      populate: { path: 'country', select: 'name' },
    }).sort({ name: 1, _id: 1 }).lean(),
    Subject.find({ status: 'active' }).select('name curriculum').populate({
      path: 'curriculum',
      select: 'name grade',
      populate: {
        path: 'grade',
        select: 'name country',
        populate: { path: 'country', select: 'name' },
      },
    }).sort({ name: 1, _id: 1 }).lean(),
    TestTopic.find({ status: 'active' }).select('name code subject').populate({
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
    }).sort({ name: 1, _id: 1 }).lean(),
  ])
  const countryIds = new Set(countryRecords.map((record) => record._id.toString()))
  const activeGrades = gradeRecords.filter((record) => countryIds.has(referenceId(record.country)))
  const gradeIds = new Set(activeGrades.map((record) => record._id.toString()))
  const activeCurriculums = curriculumRecords.filter((record) => gradeIds.has(referenceId(record.grade)))
  const curriculumIds = new Set(activeCurriculums.map((record) => record._id.toString()))
  const activeSubjects = subjectRecords.filter((record) => curriculumIds.has(referenceId(record.curriculum)))
  const subjectIds = new Set(activeSubjects.map((record) => record._id.toString()))
  const activeTopics = topicRecords.filter((record) => subjectIds.has(referenceId(record.subject)))
  const total = catalog.total?.[0]?.value || 0

  res.set('Cache-Control', 'public, max-age=15, s-maxage=30, stale-while-revalidate=60')
  return res.status(200).json({
    success: true,
    data: {
      testSeries: catalog.testSeries || [],
      categories: {
        countries: mapCategories(countryRecords, getTestCounts(catalog.countries || []), null, ['countryCode']),
        grades: mapCategories(
          activeGrades,
          getTestCounts(catalog.grades || []),
          { field: 'country', output: 'countryId' },
          [],
          (grade) => grade.country?.name,
        ),
        curriculums: mapCategories(
          activeCurriculums,
          getTestCounts(catalog.curriculums || []),
          { field: 'grade', output: 'gradeId' },
          [],
          (curriculum) => [curriculum.grade?.name, curriculum.grade?.country?.name].filter(Boolean).join(', '),
        ),
        subjects: mapCategories(
          activeSubjects,
          getTestCounts(catalog.subjects || []),
          { field: 'curriculum', output: 'curriculumId' },
          [],
          (subject) => [
            subject.curriculum?.name,
            subject.curriculum?.grade?.name,
            subject.curriculum?.grade?.country?.name,
          ].filter(Boolean).join(', '),
        ),
        topics: mapCategories(
          activeTopics,
          getTestCounts(catalog.topics || []),
          { field: 'subject', output: 'subjectId' },
          ['code'],
          (topic) => [
            topic.subject?.name,
            topic.subject?.curriculum?.name,
            topic.subject?.curriculum?.grade?.name,
            topic.subject?.curriculum?.grade?.country?.name,
          ].filter(Boolean).join(', '),
        ),
      },
    },
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  })
}
