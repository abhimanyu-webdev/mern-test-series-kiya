import mongoose from 'mongoose'

const questionOptionSchema = new mongoose.Schema(
  {
    text: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
    },
    image: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
      validate: {
        validator: (value) => !value || /^https?:\/\/\S+$/i.test(value)
          || /^\/api\/uploads\/questions\/[a-z0-9-]+\.(?:jpg|png|webp)$/i.test(value),
        message: 'Option image must be a valid image URL.',
      },
    },
  },
  { _id: false },
)

const questionSchema = new mongoose.Schema(
  {
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
      select: false,
    },
    testSeries: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TestSeries',
      required: true,
      index: true,
    },
    questionType: {
      type: String,
      enum: ['single_choice', 'multiple_choice', 'true_false', 'fill_blanks', 'short_answer', 'long_answer'],
      required: true,
      index: true,
    },
    questionText: {
      type: String,
      trim: true,
      default: '',
      maxlength: 8000,
    },
    readingPassage: {
      type: String,
      trim: true,
      default: '',
      maxlength: 20000,
    },
    questionImage: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
      validate: {
        validator: (value) => !value || /^https?:\/\/\S+$/i.test(value)
          || /^\/api\/uploads\/questions\/[a-z0-9-]+\.(?:jpg|png|webp)$/i.test(value),
        message: 'Question image must be a valid image URL.',
      },
    },
    options: {
      type: [questionOptionSchema],
      default: [],
    },
    correctOptionIndexes: {
      type: [Number],
      default: [],
      select: false,
    },
    correctAnswer: {
      type: String,
      trim: true,
      default: '',
      select: false,
    },
    acceptedAnswers: {
      type: [String],
      default: [],
      select: false,
    },
    modelAnswer: {
      type: String,
      trim: true,
      maxlength: 8000,
      default: '',
      select: false,
    },
    manualEvaluation: {
      type: Boolean,
      default: false,
    },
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
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      default: 'medium',
      index: true,
    },
    explanation: {
      type: String,
      trim: true,
      maxlength: 4000,
      default: '',
      select: false,
    },
    solution: {
      type: String,
      trim: true,
      maxlength: 8000,
      default: '',
      select: false,
    },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
      index: true,
    },
  },
  { timestamps: true },
)

questionSchema.index({ testSeries: 1, status: 1, questionType: 1, difficulty: 1, createdAt: -1 })

const Question = mongoose.model('Question', questionSchema)

export default Question
