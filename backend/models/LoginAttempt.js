import mongoose from 'mongoose'

const loginAttemptSchema = new mongoose.Schema(
  {
    attemptKey: { type: String, required: true, unique: true },
    failedAttempts: { type: Number, required: true, default: 0 },
    lockedUntil: { type: Date, default: null },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
)

loginAttemptSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

const LoginAttempt = mongoose.model('LoginAttempt', loginAttemptSchema)

export default LoginAttempt
