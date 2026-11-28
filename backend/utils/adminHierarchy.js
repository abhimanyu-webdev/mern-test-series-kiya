import Country from '../models/Country.js'
import Curriculum from '../models/Curriculum.js'
import Grade from '../models/Grade.js'
import Question from '../models/Question.js'
import Subject from '../models/Subject.js'
import TestSeries from '../models/TestSeries.js'
import TestTopic from '../models/TestTopic.js'
import { assertValidObjectId, createHttpError } from './adminRequest.js'

const hierarchy = [
  { key: 'country', model: Country, parentField: null },
  { key: 'grade', model: Grade, parentField: 'country' },
  { key: 'curriculum', model: Curriculum, parentField: 'grade' },
  { key: 'subject', model: Subject, parentField: 'curriculum' },
  { key: 'topic', model: TestTopic, parentField: 'subject' },
  { key: 'testSeries', model: TestSeries, parentField: 'topic' },
  { key: 'question', model: Question, parentField: 'testSeries' },
]

export async function resolveHierarchyFilter(filters, targetKey, ownershipFilter = {}) {
  const targetIndex = hierarchy.findIndex(({ key }) => key === targetKey)
  if (targetIndex < 1) throw new Error(`Unknown hierarchy target "${targetKey}".`)

  const selected = new Map()
  for (let index = 0; index < targetIndex; index += 1) {
    const level = hierarchy[index]
    const id = filters[level.key]
    if (id === undefined) continue

    assertValidObjectId(id, level.key)
    const record = await level.model.findOne({ _id: id, ...ownershipFilter })
      .select(level.parentField || '_id')
      .lean()
    if (!record) throw createHttpError(404, `Selected ${level.key} was not found.`)
    selected.set(index, record)
  }
  if (selected.size === 0) return null

  const deepestIndex = Math.max(...selected.keys())
  let currentRecord = selected.get(deepestIndex)
  let currentIndex = deepestIndex
  while (currentIndex > 0) {
    const parentId = currentRecord[hierarchy[currentIndex].parentField]
    if (!parentId) throw createHttpError(409, 'Selected hierarchy contains a missing parent reference.')
    currentIndex -= 1
    const selectedParent = selected.get(currentIndex)
    if (selectedParent && selectedParent._id.toString() !== parentId.toString()) {
      throw createHttpError(
        400,
        `Selected ${hierarchy[currentIndex + 1].key} does not belong to the selected ${hierarchy[currentIndex].key}.`,
      )
    }

    currentRecord = selectedParent || await hierarchy[currentIndex].model.findOne({ _id: parentId, ...ownershipFilter })
      .select(hierarchy[currentIndex].parentField || '_id')
      .lean()
    if (!currentRecord) throw createHttpError(409, 'Selected hierarchy contains a missing parent record.')
  }

  let descendantIds = [selected.get(deepestIndex)._id]
  for (let index = deepestIndex + 1; index < targetIndex; index += 1) {
    const level = hierarchy[index]
    descendantIds = await level.model.distinct('_id', {
      ...ownershipFilter,
      [level.parentField]: { $in: descendantIds },
    })
  }

  return {
    [hierarchy[targetIndex].parentField]: { $in: descendantIds },
  }
}
