import mongoose from 'mongoose'

const gradeSchema = new mongoose.Schema(
  {
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
      select: false,
    },
    country: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Country',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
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
        message: 'Grade number / display order must be a whole number.',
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

gradeSchema.index({ country: 1, nameKey: 1 }, { unique: true })
gradeSchema.index({ country: 1, status: 1, sortOrder: 1, name: 1 })

const Grade = mongoose.model('Grade', gradeSchema)

export default Grade
