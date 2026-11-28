import mongoose from 'mongoose'

const testSeriesSetCounterSchema = new mongoose.Schema(
  {
    country: { type: mongoose.Schema.Types.ObjectId, ref: 'Country', required: true },
    grade: { type: mongoose.Schema.Types.ObjectId, ref: 'Grade', required: true },
    curriculum: { type: mongoose.Schema.Types.ObjectId, ref: 'Curriculum', required: true },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    topic: { type: mongoose.Schema.Types.ObjectId, ref: 'TestTopic', required: true },
    difficultyLevel: {
      type: String,
      enum: ['Beginner', 'Intermediate', 'Advance'],
      required: true,
    },
    nextSetNumber: { type: Number, min: 0, required: true, default: 0 },
  },
  { timestamps: true },
)

testSeriesSetCounterSchema.index(
  { country: 1, grade: 1, curriculum: 1, subject: 1, topic: 1, difficultyLevel: 1 },
  { name: 'hierarchy_difficultyLevel_unique', unique: true },
)

export default mongoose.model('TestSeriesSetCounter', testSeriesSetCounterSchema)
