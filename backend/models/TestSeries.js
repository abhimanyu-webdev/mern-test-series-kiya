import mongoose from 'mongoose'

const testSeriesSchema = new mongoose.Schema(
  {
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
      select: false,
    },
    topic: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TestTopic',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    titleKey: {
      type: String,
      required: true,
      select: false,
    },
    code: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      maxlength: 40,
      match: /^[A-Z0-9][A-Z0-9_-]*$/,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    instructions: {
      type: String,
      trim: true,
      maxlength: 5000,
      default: '',
    },
    testType: {
      type: String,
      enum: ['practice_test', 'mock_test', 'assessment', 'exam'],
      default: 'practice_test',
      index: true,
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      default: 'medium',
      index: true,
    },
    difficultyLevel: {
      type: String,
      enum: ['Beginner', 'Intermediate', 'Advance'],
      default: undefined,
    },
    setScope: {
      country: { type: mongoose.Schema.Types.ObjectId, ref: 'Country' },
      grade: { type: mongoose.Schema.Types.ObjectId, ref: 'Grade' },
      curriculum: { type: mongoose.Schema.Types.ObjectId, ref: 'Curriculum' },
      subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject' },
      topic: { type: mongoose.Schema.Types.ObjectId, ref: 'TestTopic' },
    },
    setNumber: {
      type: Number,
      min: 1,
      default: undefined,
      validate: {
        validator: Number.isInteger,
        message: 'Set number must be a whole number.',
      },
    },
    questionCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    totalQuestions: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'Total questions must be a whole number.',
      },
    },
    totalMarks: {
      type: Number,
      required: true,
      min: 0.01,
    },
    passingMarks: {
      type: Number,
      required: true,
      min: 0,
    },
    durationMinutes: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'Duration must be a whole number of minutes.',
      },
    },
    negativeMarkingEnabled: {
      type: Boolean,
      default: false,
    },
    negativeMarks: {
      type: Number,
      min: 0,
      default: 0,
    },
    startDate: {
      type: Date,
      default: null,
    },
    endDate: {
      type: Date,
      default: null,
    },
    randomizeQuestions: {
      type: Boolean,
      default: false,
    },
    showResultsImmediately: {
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: ['draft', 'published', 'inactive'],
      default: 'draft',
      index: true,
    },
  },
  { timestamps: true },
)

testSeriesSchema.index({ code: 1 }, { unique: true })
testSeriesSchema.index({ topic: 1, titleKey: 1 }, { unique: true })
testSeriesSchema.index({ topic: 1, status: 1, createdAt: -1 })
testSeriesSchema.index(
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

const TestSeries = mongoose.model('TestSeries', testSeriesSchema)

export default TestSeries
