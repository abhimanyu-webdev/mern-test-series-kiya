import mongoose from 'mongoose'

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

  console.log(`MongoDB connected to database "${dbName}".`)
}
