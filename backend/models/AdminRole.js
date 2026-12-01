import mongoose from 'mongoose'

const adminRoleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    nameKey: {
      type: String,
      required: true,
      select: false,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    permissions: {
      type: [String],
      default: [],
    },
    defaultForTeachers: {
      type: Boolean,
      default: false,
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

adminRoleSchema.index({ nameKey: 1 }, { unique: true })

const AdminRole = mongoose.model('AdminRole', adminRoleSchema)

export default AdminRole
