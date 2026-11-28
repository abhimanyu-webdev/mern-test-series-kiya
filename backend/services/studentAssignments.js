import StudentTestAssignment from '../models/StudentTestAssignment.js'
import TestAttempt from '../models/TestAttempt.js'
import { ensureStudentWelcomeTokens, getOrCreateStudentWallet } from './studentWallet.js'
import { createHttpError } from '../utils/adminRequest.js'

export async function completeSubmittedAssignments(studentId, testSeriesIds) {
  if (!testSeriesIds.length) return
  await StudentTestAssignment.updateMany(
    { student: studentId, testSeries: { $in: testSeriesIds }, status: 'assigned' },
    { $set: { status: 'completed', completedAt: new Date() } },
  )
}

export async function completeAssignmentForAttempt(attempt) {
  await completeSubmittedAssignments(attempt.student, [attempt.testSeries])
}

export async function getPendingAssignedTestSeriesIds(studentId) {
  const assignments = await StudentTestAssignment.find({ student: studentId, status: 'assigned' })
    .select('testSeries')
    .lean()
  if (!assignments.length) return []

  const assignedIds = assignments.map((assignment) => assignment.testSeries)
  const submittedIds = await TestAttempt.distinct('testSeries', {
    student: studentId,
    testSeries: { $in: assignedIds },
    status: { $ne: 'in_progress' },
  })
  await completeSubmittedAssignments(studentId, submittedIds)

  const submitted = new Set(submittedIds.map((id) => id.toString()))
  const pendingIds = assignedIds.filter((id) => !submitted.has(id.toString()))
  return pendingIds
}

export async function enforceAssignedTestGate(studentId, requestedTestSeriesId) {
  const pendingIds = await getPendingAssignedTestSeriesIds(studentId)
  if (pendingIds.length && !pendingIds.some((id) => id.toString() === requestedTestSeriesId.toString())) {
    throw createHttpError(423, 'Complete all tests assigned to you before starting another test.')
  }
}

export async function getStudentWalletSummary(studentId, { includeRevoked = false } = {}) {
  await ensureStudentWelcomeTokens(studentId)
  const [wallet, assignments] = await Promise.all([
    getOrCreateStudentWallet(studentId),
    StudentTestAssignment.find({
      student: studentId,
      ...(includeRevoked ? {} : { status: { $ne: 'revoked' } }),
    })
      .populate('testSeries', 'title code totalQuestions durationMinutes status')
      .sort({ assignedAt: -1, _id: -1 })
      .lean(),
  ])
  const seriesIds = assignments.map((assignment) => assignment.testSeries?._id).filter(Boolean)
  const attempts = seriesIds.length
    ? await TestAttempt.find({ student: studentId, testSeries: { $in: seriesIds } })
      .select('testSeries status updatedAt')
      .lean()
    : []
  const attemptBySeries = new Map(attempts.map((attempt) => [attempt.testSeries.toString(), attempt]))
  const newlyCompleted = assignments
    .filter((assignment) => {
      const attempt = assignment.testSeries && attemptBySeries.get(assignment.testSeries._id.toString())
      return assignment.status === 'assigned' && attempt && attempt.status !== 'in_progress'
    })
    .map((assignment) => assignment.testSeries._id)
  await completeSubmittedAssignments(studentId, newlyCompleted)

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
    assignments: assignments.map((assignment) => {
      const series = assignment.testSeries
      const attempt = series && attemptBySeries.get(series._id.toString())
      const status = assignment.status === 'assigned' && attempt && attempt.status !== 'in_progress'
        ? 'completed'
        : assignment.status
      return {
        id: assignment._id,
        status,
        assignedAt: assignment.assignedAt,
        completedAt: status === 'completed' ? assignment.completedAt || attempt?.updatedAt || null : assignment.completedAt,
        testSeries: series ? {
          id: series._id,
          title: series.title,
          code: series.code,
          tokenCost: series.totalQuestions,
          durationMinutes: series.durationMinutes,
          status: series.status,
        } : null,
        attemptId: attempt?._id || null,
        attemptStatus: attempt?.status || null,
      }
    }),
  }
}
