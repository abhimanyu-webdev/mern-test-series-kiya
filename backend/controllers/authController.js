import { createHmac, randomInt, timingSafeEqual } from 'node:crypto'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import EmailOtp from '../models/EmailOtp.js'
import LoginAttempt from '../models/LoginAttempt.js'
import User from '../models/User.js'
import { hashOtp, MAX_OTP_ATTEMPTS } from '../services/emailOtpService.js'
import { resolveAdminAccess } from '../services/adminAccess.js'
import { initializeWebsiteSettings } from '../models/WebsiteSettings.js'
import { sendAdminSettingsNotification, sendVerificationCode } from '../services/emailService.js'
import { grantStudentWelcomeTokens, studentStarterTokenCount } from '../services/studentWallet.js'

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
}

const OTP_LIFETIME_MS = 10 * 60 * 1000
const OTP_RESEND_WAIT_MS = 60 * 1000

function createToken(userId, timeoutMinutes) {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: `${timeoutMinutes}m` })
}

function setAuthCookie(res, userId, timeoutMinutes) {
  res.cookie('token', createToken(userId, timeoutMinutes), {
    ...cookieOptions,
    maxAge: timeoutMinutes * 60 * 1000,
  })
}

function getPublicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role || 'student',
  }
}

function normalizeEmail(email) {
  if (typeof email !== 'string') return null
  const cleanEmail = email.trim().toLowerCase()
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ? cleanEmail : null
}

function getLoginAttemptKey(req, email) {
  return createHmac('sha256', process.env.JWT_SECRET)
    .update(`${req.ip || 'unknown'}:${email}`)
    .digest('hex')
}

async function recordFailedLogin(attemptKey, maximumAttempts) {
  const now = new Date()
  const update = {
    $inc: { failedAttempts: 1 },
    $set: { expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000) },
    $setOnInsert: { attemptKey },
  }
  let attempt
  try {
    attempt = await LoginAttempt.findOneAndUpdate(
      { attemptKey },
      update,
      { new: true, upsert: true, setDefaultsOnInsert: true },
    )
  } catch (error) {
    if (error.code !== 11000) throw error
    attempt = await LoginAttempt.findOneAndUpdate({ attemptKey }, update, { new: true })
  }

  if (attempt.failedAttempts >= maximumAttempts && (!attempt.lockedUntil || attempt.lockedUntil <= now)) {
    attempt.lockedUntil = new Date(now.getTime() + 15 * 60 * 1000)
    await attempt.save()
  }
  return attempt
}

export async function sendOtp(req, res) {
  const email = normalizeEmail(req.body?.email)
  if (!email) {
    return res.status(400).json({ message: 'Enter a valid email address.' })
  }

  if (await User.exists({ email })) {
    return res.status(409).json({ message: 'An account with this email already exists.' })
  }

  const now = new Date()
  const currentOtp = await EmailOtp.findOne({ email })
  if (currentOtp && now.getTime() - currentOtp.lastSentAt.getTime() < OTP_RESEND_WAIT_MS) {
    const retryAfter = Math.ceil(
      (OTP_RESEND_WAIT_MS - (now.getTime() - currentOtp.lastSentAt.getTime())) / 1000,
    )
    return res.status(429).json({
      message: `Please wait ${retryAfter} seconds before requesting another code.`,
      retryAfter,
    })
  }

  const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
  const codeHash = hashOtp(email, code)
  const otpRecord = await EmailOtp.findOneAndUpdate(
    { email },
    {
      codeHash,
      expiresAt: new Date(now.getTime() + OTP_LIFETIME_MS),
      lastSentAt: now,
      attempts: 0,
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  )

  try {
    await sendVerificationCode(email, code)
  } catch (error) {
    await EmailOtp.deleteOne({ _id: otpRecord._id, codeHash })
    const deliveryError = new Error('Verification email could not be sent. Check the email settings and try again.')
    deliveryError.statusCode = 503
    deliveryError.expose = true
    deliveryError.cause = error
    throw deliveryError
  }

  return res.status(200).json({
    message: 'Verification code sent. Check your email inbox.',
    expiresInSeconds: OTP_LIFETIME_MS / 1000,
  })
}

export async function register(req, res) {
  const { name, password, role, otp } = req.body ?? {}
  const email = normalizeEmail(req.body?.email)

  if (
    typeof name !== 'string' ||
    typeof password !== 'string' ||
    !name.trim() ||
    !email ||
    !password ||
    typeof otp !== 'string' ||
    !['student', 'tutor'].includes(role)
  ) {
    return res.status(400).json({ message: 'Complete every field and verify your email code.' })
  }

  const cleanName = name.trim()
  if (cleanName.length > 80) {
    return res.status(400).json({ message: 'Name must be 80 characters or fewer.' })
  }

  if (password.length < 8) {
    return res.status(400).json({ message: 'Password must be at least 8 characters.' })
  }

  if (!/^\d{6}$/.test(otp)) {
    return res.status(400).json({ message: 'Enter the 6-digit code sent to your email.' })
  }

  if (await User.exists({ email })) {
    return res.status(409).json({ message: 'An account with this email already exists.' })
  }

  const otpRecord = await EmailOtp.findOne({ email, expiresAt: { $gt: new Date() } })
  if (!otpRecord) {
    return res.status(400).json({ message: 'The code is missing or expired. Request a new one.' })
  }

  if (otpRecord.attempts >= MAX_OTP_ATTEMPTS) {
    return res.status(429).json({ message: 'Too many incorrect codes. Request a new code and try again.' })
  }

  const expectedHash = Buffer.from(otpRecord.codeHash, 'hex')
  const submittedHash = Buffer.from(hashOtp(email, otp), 'hex')
  if (!timingSafeEqual(expectedHash, submittedHash)) {
    await EmailOtp.updateOne({ _id: otpRecord._id }, { $inc: { attempts: 1 } })
    return res.status(400).json({ message: 'That code is incorrect. Check your email and try again.' })
  }

  let user
  try {
    user = await User.create({
      name: cleanName,
      email,
      password: await bcrypt.hash(password, 12),
      role,
      starterTokensPending: role === 'student',
      emailVerified: true,
    })
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'An account with this email already exists.' })
    }
    throw error
  }

  if (role === 'student') await grantStudentWelcomeTokens(user._id)
  await EmailOtp.deleteOne({ _id: otpRecord._id })
  const settings = await initializeWebsiteSettings()
  setAuthCookie(res, user._id, settings.security.sessionTimeoutMinutes)
  if (role === 'student') {
    void sendAdminSettingsNotification('registration', {
      subject: 'New Kiya Learning student registration',
      text: `${cleanName} (${email}) has verified their email and created a student account.`,
    }).catch((error) => {
      console.error('New student registration notification could not be sent:', error.message)
    })
  }
  return res.status(201).json({
    message: role === 'student'
      ? `Your account is ready. ${studentStarterTokenCount} starter tokens were added to your wallet.`
      : 'Your account is ready.',
    user: getPublicUser(user),
  })
}

export async function login(req, res) {
  const email = normalizeEmail(req.body?.email)
  const { password } = req.body ?? {}

  if (!email || typeof password !== 'string' || !password) {
    return res.status(400).json({ message: 'Enter your email and password to continue.' })
  }

  const [settings, user] = await Promise.all([
    initializeWebsiteSettings(),
    User.findOne({ email }).select('+password +starterTokensPending'),
  ])
  const attemptKey = getLoginAttemptKey(req, email)
  const currentAttempt = await LoginAttempt.findOne({ attemptKey })
  if (currentAttempt?.lockedUntil > new Date()) {
    return res.status(429).json({
      message: 'Too many failed sign-in attempts. Try again in 15 minutes.',
    })
  }

  if (!user || !(await bcrypt.compare(password, user.password))) {
    const failedAttempt = await recordFailedLogin(attemptKey, settings.security.maximumLoginAttempts)
    if (failedAttempt.lockedUntil > new Date()) {
      return res.status(429).json({
        message: 'Too many failed sign-in attempts. Try again in 15 minutes.',
      })
    }
    return res.status(401).json({ message: 'Email or password is incorrect.' })
  }

  if (user.role === 'student' && user.starterTokensPending) {
    await grantStudentWelcomeTokens(user._id)
  }
  await LoginAttempt.deleteOne({ attemptKey })
  setAuthCookie(res, user._id, settings.security.sessionTimeoutMinutes)
  return res.status(200).json({
    message: 'Welcome back.',
    user: getPublicUser(user),
  })
}

export function logout(req, res) {
  res.clearCookie('token', {
    httpOnly: cookieOptions.httpOnly,
    secure: cookieOptions.secure,
    sameSite: cookieOptions.sameSite,
  })
  return res.status(200).json({ message: 'You have been signed out.' })
}

export async function getMe(req, res) {
  const user = await User.findById(req.userId)
  if (!user) {
    return res.status(404).json({ message: 'Account not found.' })
  }
  const access = ['admin', 'tutor'].includes(user.role)
    ? await resolveAdminAccess(user)
    : { isSuperAdmin: false, adminRole: null, permissions: [] }
  return res.status(200).json({
    user: {
      ...getPublicUser(user),
      isSuperAdmin: access.isSuperAdmin,
      adminRole: access.adminRole,
      permissions: access.permissions,
    },
  })
}
