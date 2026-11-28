import mongoose from 'mongoose'

const testTopicSchema = new mongoose.Schema(
  {
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
      select: false,
    },
    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      required: true,
      index: true,
    },
    parentTopic: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TestTopic',
      default: null,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    nameKey: {
      type: String,
      required: true,
      select: false,
    },
    code: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      maxlength: 32,
      match: /^[A-Z0-9][A-Z0-9_-]*$/,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    sortOrder: {
      type: Number,
      min: 0,
      default: 0,
      validate: {
        validator: Number.isInteger,
        message: 'Display order must be a whole number.',
      },
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      default: 'medium',
      index: true,
    },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_document, record) {
        delete record.nameKey
        return record
      },
    },
  },
)

testTopicSchema.index({ subject: 1, nameKey: 1 }, { unique: true })
testTopicSchema.index({ subject: 1, code: 1 }, { unique: true })
testTopicSchema.index({ subject: 1, status: 1, sortOrder: 1, name: 1 })

const TestTopic = mongoose.model('TestTopic', testTopicSchema)

export default TestTopic
