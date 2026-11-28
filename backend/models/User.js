import mongoose from 'mongoose'

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ['admin', 'student', 'tutor'],
      default: 'student',
      index: true,
    },
    adminRole: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AdminRole',
      default: null,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
      select: false,
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    starterTokensPending: {
      type: Boolean,
      default: false,
      select: false,
    },
  },
  { timestamps: true },
)

const User = mongoose.model('User', userSchema)

export default User
