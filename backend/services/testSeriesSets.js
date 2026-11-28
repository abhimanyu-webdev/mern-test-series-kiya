import Country from '../models/Country.js'
import Curriculum from '../models/Curriculum.js'
import Grade from '../models/Grade.js'
import Subject from '../models/Subject.js'
import TestSeries from '../models/TestSeries.js'
import TestSeriesSetCounter from '../models/TestSeriesSetCounter.js'
import TestTopic from '../models/TestTopic.js'
import { createHttpError } from '../utils/adminRequest.js'

export const levelQuestionCounts = Object.freeze({
  Beginner: 10,
  Intermediate: 20,
  Advance: 30,
})

const levelNames = new Set(Object.keys(levelQuestionCounts))

export function isLevelBasedSeries(series) {
  return levelNames.has(series?.difficultyLevel)
}

export function hasRequiredActiveQuestionCount(series, count) {
  return isLevelBasedSeries(series)
    ? count === series.totalQuestions
    : count >= series.totalQuestions
}

export function canAddQuestion(series, questionCount) {
  return !isLevelBasedSeries(series) || questionCount < levelQuestionCounts[series.difficultyLevel]
}

export function getLevelSeriesDefaults(difficultyLevel) {
  if (!levelNames.has(difficultyLevel)) {
    throw createHttpError(400, 'Choose Beginner, Intermediate, or Advance for the difficulty level.')
  }
  return {
    difficultyLevel,
    totalQuestions: levelQuestionCounts[difficultyLevel],
    status: 'draft',
  }
}

export function isDuplicateKeyError(error) {
  return error?.code === 11000
}

async function getScope(topicId, difficultyLevel) {
  if (!levelNames.has(difficultyLevel)) {
    throw createHttpError(400, 'Difficulty level must be Beginner, Intermediate, or Advance.')
  }
  const topic = await TestTopic.findById(topicId).select('subject').lean()
  if (!topic) throw createHttpError(404, 'Selected test topic was not found.')
  const subject = await Subject.findById(topic.subject).select('curriculum').lean()
  if (!subject) throw createHttpError(409, 'Selected topic has a missing subject.')
  const curriculum = await Curriculum.findById(subject.curriculum).select('grade').lean()
  if (!curriculum) throw createHttpError(409, 'Selected subject has a missing curriculum.')
  const grade = await Grade.findById(curriculum.grade).select('country').lean()
  if (!grade) throw createHttpError(409, 'Selected curriculum has a missing grade.')
  const country = await Country.findById(grade.country).select('_id').lean()
  if (!country) throw createHttpError(409, 'Selected grade has a missing country.')

  return {
    country: country._id,
    grade: grade._id,
    curriculum: curriculum._id,
    subject: subject._id,
    topic: topic._id,
    difficultyLevel,
  }
}

function isSameScope(left, right) {
  return ['country', 'grade', 'curriculum', 'subject', 'topic', 'difficultyLevel']
    .every((field) => String(left[field]) === String(right[field]))
}

export async function previewNextSetNumber(topicId, difficultyLevel) {
  const scope = await getScope(topicId, difficultyLevel)
  const seriesScope = {
    'setScope.country': scope.country,
    'setScope.grade': scope.grade,
    'setScope.curriculum': scope.curriculum,
    'setScope.subject': scope.subject,
    'setScope.topic': scope.topic,
  }
  const [counter, latestSeries] = await Promise.all([
    TestSeriesSetCounter.findOne(scope).select('nextSetNumber').lean(),
    TestSeries.findOne({ ...seriesScope, difficultyLevel, setNumber: { $type: 'number' } })
      .sort({ setNumber: -1 })
      .select('setNumber')
      .lean(),
  ])
  return Math.max(counter?.nextSetNumber || 0, latestSeries?.setNumber || 0) + 1
}

export async function allocateScopedCounter(scope, currentMaximum, CounterModel = TestSeriesSetCounter) {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    try {
      const ensuredCounter = await CounterModel.findOneAndUpdate(
        scope,
        { $setOnInsert: { nextSetNumber: currentMaximum } },
        { upsert: true, new: true, setDefaultsOnInsert: false },
      )
      if (!ensuredCounter || !isSameScope(ensuredCounter, scope)) {
        throw new Error('Set number counter scope did not match the requested hierarchy.')
      }

      const counter = await CounterModel.findOneAndUpdate(
        scope,
        { $max: { nextSetNumber: currentMaximum } },
        { new: true },
      )
      if (!counter) continue
      const allocated = await CounterModel.findOneAndUpdate(
        scope,
        { $inc: { nextSetNumber: 1 } },
        { new: true },
      )
      if (allocated) return allocated.nextSetNumber
    } catch (error) {
      if (!isDuplicateKeyError(error) || attempt === 5) throw error
    }
  }

  throw createHttpError(503, 'A set number could not be allocated. Please retry.')
}

export async function allocateSetNumber(topicId, difficultyLevel) {
  const scope = await getScope(topicId, difficultyLevel)
  const latestSeries = await TestSeries.findOne({
    'setScope.country': scope.country,
    'setScope.grade': scope.grade,
    'setScope.curriculum': scope.curriculum,
    'setScope.subject': scope.subject,
    'setScope.topic': scope.topic,
    difficultyLevel,
    setNumber: { $type: 'number' },
  })
    .sort({ setNumber: -1 })
    .select('setNumber')
    .lean()
  const setNumber = await allocateScopedCounter(scope, latestSeries?.setNumber || 0)
  return {
    setNumber,
    setScope: {
      country: scope.country,
      grade: scope.grade,
      curriculum: scope.curriculum,
      subject: scope.subject,
      topic: scope.topic,
    },
  }
}
