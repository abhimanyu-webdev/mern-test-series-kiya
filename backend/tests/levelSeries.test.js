import assert from 'node:assert/strict'
import test from 'node:test'
import {
  allocateScopedCounter,
  canAddQuestion,
  getLevelSeriesDefaults,
  hasRequiredActiveQuestionCount,
  isLevelBasedSeries,
} from '../services/testSeriesSets.js'
import { hasCompleteChoiceOptions, hasQuestionPrompt, toStudentOption } from '../services/questionRules.js'
import { getOwnershipFilter, withOwnershipFilter } from '../utils/adminOwnership.js'
import { getVerifiedQuestionImageExtension } from '../utils/questionUploads.js'

class MemoryCounter {
  static documents = new Map()
  static createDuplicateOnNextUpsert = false

  static reset() {
    this.documents.clear()
    this.createDuplicateOnNextUpsert = false
  }

  static async findOneAndUpdate(scope, update, options = {}) {
    const key = ['country', 'grade', 'curriculum', 'subject', 'topic', 'difficultyLevel']
      .map((field) => String(scope[field]))
      .join(':')
    let document = this.documents.get(key)

    if (!document && options.upsert && this.createDuplicateOnNextUpsert) {
      this.createDuplicateOnNextUpsert = false
      this.documents.set(key, { ...scope, nextSetNumber: 0 })
      const error = new Error('simulated competing upsert')
      error.code = 11000
      throw error
    }

    if (!document && options.upsert) {
      document = { ...scope, nextSetNumber: update.$setOnInsert?.nextSetNumber || 0 }
      this.documents.set(key, document)
    }
    if (!document) return null

    if (update.$max) {
      document.nextSetNumber = Math.max(document.nextSetNumber, update.$max.nextSetNumber)
    }
    if (update.$inc) document.nextSetNumber += update.$inc.nextSetNumber
    return { ...document }
  }
}

const scope = (difficultyLevel = 'Beginner') => ({
  country: 'country-a',
  grade: 'grade-a',
  curriculum: 'curriculum-a',
  subject: 'subject-a',
  topic: 'topic-a',
  difficultyLevel,
})

test('allocates Set 1 and Set 2 in the same hierarchy and level', async () => {
  MemoryCounter.reset()
  assert.equal(await allocateScopedCounter(scope(), 0, MemoryCounter), 1)
  assert.equal(await allocateScopedCounter(scope(), 0, MemoryCounter), 2)
})

test('keeps level sequences independent and retries competing counter upserts', async () => {
  MemoryCounter.reset()
  MemoryCounter.createDuplicateOnNextUpsert = true
  assert.equal(await allocateScopedCounter(scope('Beginner'), 0, MemoryCounter), 1)
  assert.equal(await allocateScopedCounter(scope('Intermediate'), 0, MemoryCounter), 1)
  assert.equal(await allocateScopedCounter(scope('Advance'), 0, MemoryCounter), 1)
})

test('allocates unique set numbers concurrently', async () => {
  MemoryCounter.reset()
  const numbers = await Promise.all(
    Array.from({ length: 60 }, () => allocateScopedCounter(scope(), 0, MemoryCounter)),
  )
  assert.equal(new Set(numbers).size, numbers.length)
  assert.deepEqual(numbers.sort((a, b) => a - b), Array.from({ length: 60 }, (_, index) => index + 1))
})

test('creates a draft without questions and gates activation and starting by exact level count', () => {
  assert.deepEqual(getLevelSeriesDefaults('Beginner'), {
    difficultyLevel: 'Beginner',
    totalQuestions: 10,
    status: 'draft',
  })
  const series = { difficultyLevel: 'Intermediate', totalQuestions: 20 }
  assert.equal(hasRequiredActiveQuestionCount(series, 19), false)
  assert.equal(hasRequiredActiveQuestionCount(series, 20), true)
  assert.equal(hasRequiredActiveQuestionCount(series, 21), false)
})

test('enforces server question capacity for each level', () => {
  assert.equal(canAddQuestion({ difficultyLevel: 'Beginner' }, 9), true)
  assert.equal(canAddQuestion({ difficultyLevel: 'Beginner' }, 10), false)
  assert.equal(canAddQuestion({ difficultyLevel: 'Advance' }, 29), true)
  assert.equal(canAddQuestion({ difficultyLevel: 'Advance' }, 30), false)
})

test('accepts text-only and image-only prompts and option content', () => {
  assert.equal(hasQuestionPrompt({ questionText: 'Prompt', questionImage: '' }), true)
  assert.equal(hasQuestionPrompt({ questionText: '', questionImage: '/question.png' }), true)
  assert.equal(hasQuestionPrompt({ questionText: '', questionImage: '' }), false)
  assert.equal(hasCompleteChoiceOptions([{ text: 'Answer' }, { image: '/answer.png' }], 2), true)
  assert.equal(hasCompleteChoiceOptions([{ text: '' }, { image: '' }], 2), false)
  assert.deepEqual(toStudentOption('Legacy text option'), 'Legacy text option')
  assert.deepEqual(toStudentOption({ text: '', image: '/answer.png' }), { text: '', image: '/answer.png' })
})

test('validates supported uploaded image signatures against their MIME types', () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const jpeg = Buffer.from([0xff, 0xd8, 0xff])
  const webp = Buffer.from('RIFF0000WEBP', 'ascii')
  assert.equal(getVerifiedQuestionImageExtension({ buffer: png, mimetype: 'image/png' }), 'png')
  assert.equal(getVerifiedQuestionImageExtension({ buffer: jpeg, mimetype: 'image/jpeg' }), 'jpg')
  assert.equal(getVerifiedQuestionImageExtension({ buffer: webp, mimetype: 'image/webp' }), 'webp')
  assert.equal(getVerifiedQuestionImageExtension({ buffer: png, mimetype: 'image/jpeg' }), '')
})

test('keeps teacher ownership scoped and legacy records compatible', () => {
  const teacherRequest = { adminAccess: { accountRole: 'tutor' }, userId: 'teacher-a' }
  assert.deepEqual(getOwnershipFilter(teacherRequest), { createdBy: 'teacher-a' })
  assert.deepEqual(withOwnershipFilter(teacherRequest, { _id: 'series-b' }), {
    _id: 'series-b',
    createdBy: 'teacher-a',
  })
  assert.deepEqual(getOwnershipFilter({ adminAccess: { accountRole: 'admin' }, userId: 'admin-a' }), {})
  assert.equal(isLevelBasedSeries({ totalQuestions: 4 }), false)
  assert.equal(hasRequiredActiveQuestionCount({ totalQuestions: 2 }, 3), true)
})
