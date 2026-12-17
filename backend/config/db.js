import mongoose from 'mongoose'
import TestAttempt from '../models/TestAttempt.js'

export async function connectDB() {
  const uri = process.env.MONGODB_URI
  const dbName = process.env.DB_NAME

  if (!uri || !dbName) {
    throw new Error('MONGODB_URI and DB_NAME must be set in the backend environment.')
  }

  await mongoose.connect(uri, {
    dbName,
    serverSelectionTimeoutMS: 5000,
  })

  const collection = mongoose.connection.collection('testattempts')
  let indexes = []
  try {
    indexes = await collection.indexes()
  } catch (error) {
    if (error.codeName !== 'NamespaceNotFound') throw error
  }
  const legacyUniqueIndex = indexes.find((index) => (
    index.name === 'student_1_testSeries_1'
    && index.unique
    && !index.partialFilterExpression
  ))
  if (legacyUniqueIndex) await collection.dropIndex('student_1_testSeries_1')
  await collection.updateMany({ isAdminAttempt: { $exists: false } }, { $set: { isAdminAttempt: false } })
  await TestAttempt.syncIndexes()

  console.log(`MongoDB connected to database "${dbName}".`)
}
