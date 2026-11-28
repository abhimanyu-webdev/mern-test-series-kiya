import mongoose from 'mongoose'

const subjectSchema = new mongoose.Schema(
  {
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
      select: false,
    },
    curriculum: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Curriculum',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    nameKey: {
      type: String,
      required: true,
      select: false,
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
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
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

subjectSchema.index({ curriculum: 1, nameKey: 1 }, { unique: true })
subjectSchema.index({ curriculum: 1, status: 1, sortOrder: 1, name: 1 })

const Subject = mongoose.model('Subject', subjectSchema)

export default Subject
