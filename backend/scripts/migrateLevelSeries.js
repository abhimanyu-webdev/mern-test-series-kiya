import dotenv from 'dotenv'
import mongoose from 'mongoose'
import { connectDB } from '../config/db.js'
import TestSeries from '../models/TestSeries.js'
import TestSeriesSetCounter from '../models/TestSeriesSetCounter.js'

dotenv.config()

try {
  await connectDB()
  await TestSeries.collection.createIndex(
    {
      'setScope.country': 1,
      'setScope.grade': 1,
      'setScope.curriculum': 1,
      'setScope.subject': 1,
      'setScope.topic': 1,
      difficultyLevel: 1,
      setNumber: 1,
    },
    {
      name: 'topic_difficultyLevel_setNumber_unique',
      unique: true,
      partialFilterExpression: {
        difficultyLevel: { $type: 'string' },
        setNumber: { $type: 'number' },
        'setScope.country': { $type: 'objectId' },
        'setScope.grade': { $type: 'objectId' },
        'setScope.curriculum': { $type: 'objectId' },
        'setScope.subject': { $type: 'objectId' },
        'setScope.topic': { $type: 'objectId' },
      },
    },
  )
  await TestSeriesSetCounter.collection.createIndex(
    { country: 1, grade: 1, curriculum: 1, subject: 1, topic: 1, difficultyLevel: 1 },
    { name: 'hierarchy_difficultyLevel_unique', unique: true },
  )
  console.log('Level-wise test-series indexes are ready. No existing records were changed.')
} catch (error) {
  console.error('Level-wise test-series migration failed:', error.message)
  process.exitCode = 1
} finally {
  await mongoose.disconnect()
}
