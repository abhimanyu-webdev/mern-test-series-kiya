import mongoose from 'mongoose'

const responseSchema = new mongoose.Schema(
  {
    selectedOptionIndexes: {
      type: [Number],
      default: [],
    },
    answerText: {
      type: String,
      maxlength: 8000,
      default: '',
    },
  },
  { _id: false },
)

const attemptQuestionSchema = new mongoose.Schema(
  {
    question: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Question',
      required: true,
    },
    questionType: {
      type: String,
      enum: ['single_choice', 'multiple_choice', 'true_false', 'fill_blanks', 'short_answer', 'long_answer'],
      required: true,
    },
    questionText: {
      type: String,
      required: true,
      maxlength: 8000,
    },
    readingPassage: {
      type: String,
      default: '',
      maxlength: 20000,
    },
    questionImage: {
      type: String,
      default: '',
    },
    options: { type: [mongoose.Schema.Types.Mixed], default: [] },
    marks: {
      type: Number,
      required: true,
      min: 0.01,
    },
    negativeMarks: {
      type: Number,
      min: 0,
      default: 0,
    },
    manualEvaluation: {
      type: Boolean,
      default: false,
    },
    correctOptionIndexes: {
      type: [Number],
      select: false,
    },
    correctAnswer: {
      type: String,
      select: false,
      default: '',
    },
    acceptedAnswers: {
      type: [String],
      select: false,
      default: [],
    },
    modelAnswer: {
      type: String,
      select: false,
      default: '',
    },
    response: {
      type: responseSchema,
      default: () => ({}),
    },
    awardedMarks: {
      type: Number,
      default: null,
    },
    reviewStatus: {
      type: String,
      enum: ['pending', 'graded'],
      default: 'pending',
    },
    isLocked: {
      type: Boolean,
      default: false,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false },
)

const testAttemptSchema = new mongoose.Schema(
  {
    isAdminAttempt: {
      type: Boolean,
      default: false,
      index: false,
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    testSeries: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TestSeries',
      required: true,
      index: true,
    },
    testSeriesTitle: {
      type: String,
      required: true,
      maxlength: 160,
    },
    testSeriesCode: {
      type: String,
      required: true,
      maxlength: 40,
    },
    status: {
      type: String,
      enum: ['in_progress', 'awaiting_review', 'submitted'],
      default: 'in_progress',
      index: true,
    },
    questionSnapshots: {
      type: [attemptQuestionSchema],
      required: true,
    },
    activeQuestionIndex: {
      type: Number,
      min: 0,
      default: 0,
    },
    activeQuestionStartedAt: {
      type: Date,
      default: null,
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
    negativeMarkingEnabled: {
      type: Boolean,
      default: false,
    },
    negativeMarks: {
      type: Number,
      default: 0,
    },
    durationMinutes: {
      type: Number,
      required: true,
      min: 1,
    },
    resultsReleased: {
      type: Boolean,
      default: false,
    },
    showResultsImmediately: {
      type: Boolean,
      default: true,
    },
    score: {
      type: Number,
      default: null,
    },
    passed: {
      type: Boolean,
      default: null,
    },
    startedAt: {
      type: Date,
      required: true,
    },
    deadlineAt: {
      type: Date,
      required: true,
    },
    submittedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
)

testAttemptSchema.index(
  { student: 1, testSeries: 1 },
  { unique: true, partialFilterExpression: { isAdminAttempt: false } },
)
testAttemptSchema.index({ status: 1, resultsReleased: 1, updatedAt: -1 })

const TestAttempt = mongoose.model('TestAttempt', testAttemptSchema)

export default TestAttempt
