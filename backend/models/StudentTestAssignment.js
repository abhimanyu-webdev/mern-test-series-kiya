import mongoose from 'mongoose'

const studentTestAssignmentSchema = new mongoose.Schema(
  {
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
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ['assigned', 'completed', 'revoked'],
      default: 'assigned',
      index: true,
    },
    assignedAt: {
      type: Date,
      default: Date.now,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
)

studentTestAssignmentSchema.index({ student: 1, testSeries: 1 }, { unique: true })
studentTestAssignmentSchema.index({ student: 1, status: 1, assignedAt: 1 })

const StudentTestAssignment = mongoose.model('StudentTestAssignment', studentTestAssignmentSchema)

export default StudentTestAssignment
