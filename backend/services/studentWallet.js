import StudentWallet from '../models/StudentWallet.js'
import User from '../models/User.js'
import { createHttpError } from '../utils/adminRequest.js'

const recentTransactionLimit = 100
export const studentStarterTokenCount = 100

export async function getOrCreateStudentWallet(studentId) {
  const existing = await StudentWallet.findOne({ student: studentId })
  if (existing) return existing

  try {
    return await StudentWallet.create({ student: studentId })
  } catch (error) {
    if (error.code !== 11000) throw error
    const wallet = await StudentWallet.findOne({ student: studentId })
    if (!wallet) throw error
    return wallet
  }
}

export async function grantStudentTokens({ studentId, adminId, amount, note = '' }) {
  const wallet = await getOrCreateStudentWallet(studentId)
  return StudentWallet.findOneAndUpdate(
    { _id: wallet._id },
    {
      $inc: { balance: amount, totalGranted: amount },
      $push: {
        transactions: {
          $each: [{
            type: 'grant',
            amount,
            note,
            performedBy: adminId,
          }],
          $position: 0,
          $slice: recentTransactionLimit,
        },
      },
    },
    { new: true, runValidators: true },
  )
}

export async function grantStudentWelcomeTokens(studentId) {
  let wallet = await StudentWallet.findOne({ student: studentId }).select('welcomeTokensGranted')
  if (!wallet?.welcomeTokensGranted) {
    try {
      wallet = await StudentWallet.findOneAndUpdate(
        { student: studentId, welcomeTokensGranted: { $ne: true } },
        {
          $set: { student: studentId, welcomeTokensGranted: true },
          $inc: { balance: studentStarterTokenCount, totalGranted: studentStarterTokenCount },
          $push: {
            transactions: {
              $each: [{
                type: 'grant',
                amount: studentStarterTokenCount,
                note: 'Welcome bonus',
                performedBy: null,
              }],
              $position: 0,
              $slice: recentTransactionLimit,
            },
          },
        },
        { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
      )
    } catch (error) {
      if (error.code !== 11000) throw error
      wallet = await StudentWallet.findOne({ student: studentId })
    }
  }
  if (!wallet) throw createHttpError(500, 'Student welcome tokens could not be granted.')

  await User.updateOne(
    { _id: studentId, role: 'student', starterTokensPending: true },
    { $set: { starterTokensPending: false } },
  )
  return wallet
}

export async function ensureStudentWelcomeTokens(studentId) {
  const pendingStudent = await User.exists({
    _id: studentId,
    role: 'student',
    starterTokensPending: true,
  })
  if (pendingStudent) return grantStudentWelcomeTokens(studentId)
  return null
}

export async function chargeTokensForTest({ studentId, testSeriesId, testSeriesTitle, amount }) {
  await ensureStudentWelcomeTokens(studentId)
  const wallet = await getOrCreateStudentWallet(studentId)
  const seriesKey = testSeriesId.toString()
  if (wallet.chargedTestSeries.some((id) => id.toString() === seriesKey)) return wallet

  const updated = await StudentWallet.findOneAndUpdate(
    {
      _id: wallet._id,
      balance: { $gte: amount },
      chargedTestSeries: { $ne: testSeriesId },
    },
    {
      $inc: { balance: -amount, totalUsed: amount },
      $addToSet: { chargedTestSeries: testSeriesId },
      $push: {
        transactions: {
          $each: [{
            type: 'test_charge',
            amount,
            testSeries: testSeriesId,
            testSeriesTitle,
            performedBy: studentId,
          }],
          $position: 0,
          $slice: recentTransactionLimit,
        },
      },
    },
    { new: true, runValidators: true },
  )
  if (updated) return updated

  const current = await StudentWallet.findById(wallet._id)
  if (!current) throw createHttpError(500, 'Student wallet could not be loaded.')
  if (current.chargedTestSeries.some((id) => id.toString() === seriesKey)) return current
  throw createHttpError(
    402,
    `Not enough tokens. This test costs ${amount} tokens; your balance is ${current.balance}.`,
  )
}

export function serializeStudentWallet(wallet) {
  return {
    balance: wallet.balance,
    totalGranted: wallet.totalGranted,
    totalUsed: wallet.totalUsed,
    transactions: wallet.transactions.map((transaction) => ({
      id: transaction._id,
      type: transaction.type,
      amount: transaction.amount,
      note: transaction.note,
      testSeries: transaction.testSeries,
      testSeriesTitle: transaction.testSeriesTitle,
      createdAt: transaction.createdAt,
    })),
  }
}
