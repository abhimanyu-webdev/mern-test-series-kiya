import { createHttpError } from '../utils/adminRequest.js'

const answerKeyFields = [
  '+questionSnapshots.correctOptionIndexes',
  '+questionSnapshots.correctAnswer',
  '+questionSnapshots.acceptedAnswers',
  '+questionSnapshots.modelAnswer',
].join(' ')

function normalizeText(value) {
  return String(value || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase()
}

function sameIndexes(selected, correct) {
  if (selected.length !== correct.length) return false
  const expected = new Set(correct)
  return selected.every((index) => expected.has(index))
}

function hasWrittenResponse(question) {
  return Boolean(question.response?.answerText?.trim())
}

function scoreQuestion(question, attempt) {
  const selected = question.response?.selectedOptionIndexes || []
  const answerText = normalizeText(question.response?.answerText)

  if (question.questionType === 'single_choice' || question.questionType === 'multiple_choice') {
    const correct = sameIndexes(selected, question.correctOptionIndexes || [])
    const penalty = attempt.negativeMarkingEnabled
      ? question.negativeMarks || attempt.negativeMarks
      : 0
    return { awardedMarks: correct ? question.marks : selected.length ? -penalty : 0, reviewStatus: 'graded' }
  }

  if (question.questionType === 'true_false') {
    const correct = answerText === normalizeText(question.correctAnswer)
    const penalty = attempt.negativeMarkingEnabled
      ? question.negativeMarks || attempt.negativeMarks
      : 0
    return { awardedMarks: correct ? question.marks : answerText ? -penalty : 0, reviewStatus: 'graded' }
  }

  if (question.questionType === 'fill_blanks') {
    const correct = (question.acceptedAnswers || []).some((answer) => normalizeText(answer) === answerText)
    const penalty = attempt.negativeMarkingEnabled
      ? question.negativeMarks || attempt.negativeMarks
      : 0
    return { awardedMarks: correct ? question.marks : answerText ? -penalty : 0, reviewStatus: 'graded' }
  }

  if (!hasWrittenResponse(question)) {
    return { awardedMarks: 0, reviewStatus: 'graded' }
  }
  if (question.manualEvaluation) {
    return { awardedMarks: null, reviewStatus: 'pending' }
  }
  return {
    awardedMarks: answerText === normalizeText(question.modelAnswer) ? question.marks : 0,
    reviewStatus: 'graded',
  }
}

export function calculateAttemptScore(attempt) {
  const pendingQuestions = []
  let earnedQuestionMarks = 0
  let possibleQuestionMarks = 0

  for (const question of attempt.questionSnapshots) {
    possibleQuestionMarks += question.marks
    if (question.awardedMarks === null || question.awardedMarks === undefined) {
      pendingQuestions.push(question)
    } else {
      earnedQuestionMarks += question.awardedMarks
    }
  }

  const scaledScore = possibleQuestionMarks
    ? Math.max(0, (earnedQuestionMarks / possibleQuestionMarks) * attempt.totalMarks)
    : 0
  attempt.score = Math.round(scaledScore * 100) / 100
  attempt.passed = pendingQuestions.length === 0 ? attempt.score >= attempt.passingMarks : null
  attempt.status = pendingQuestions.length ? 'awaiting_review' : 'submitted'
  return { pendingQuestions, score: attempt.score }
}

export function isObjectiveAnswerCorrect(question, response = question.response) {
  const selected = response?.selectedOptionIndexes || []
  const answerText = normalizeText(response?.answerText)

  if (question.questionType === 'single_choice' || question.questionType === 'multiple_choice') {
    return sameIndexes(selected, question.correctOptionIndexes || [])
  }
  if (question.questionType === 'true_false') {
    return answerText === normalizeText(question.correctAnswer)
  }
  return null
}

export async function finalizeAttempt(attempt, submittedAt = new Date()) {
  if (attempt.status !== 'in_progress') return attempt
  for (const question of attempt.questionSnapshots) {
    const result = scoreQuestion(question, attempt)
    question.awardedMarks = result.awardedMarks
    question.reviewStatus = result.reviewStatus
  }

  attempt.submittedAt = submittedAt
  calculateAttemptScore(attempt)
  await attempt.save()
  return attempt
}

export function validateManualGrades(attempt, grades) {
  if (!Array.isArray(grades) || grades.length === 0) {
    throw createHttpError(400, 'Provide a score for every answer awaiting manual review.')
  }

  const gradeMap = new Map()
  for (const grade of grades) {
    if (!grade || typeof grade.questionId !== 'string' || !Number.isFinite(grade.marksAwarded)) {
      throw createHttpError(400, 'Each manual grade must include a question ID and a valid score.')
    }
    if (gradeMap.has(grade.questionId)) {
      throw createHttpError(400, 'A question can only be graded once per request.')
    }
    gradeMap.set(grade.questionId, grade.marksAwarded)
  }

  const pending = attempt.questionSnapshots.filter((question) => question.reviewStatus === 'pending')
  if (pending.length !== gradeMap.size || pending.some((question) => !gradeMap.has(question.question.toString()))) {
    throw createHttpError(400, 'Provide a score for every answer awaiting manual review and no others.')
  }
  for (const question of pending) {
    const marksAwarded = gradeMap.get(question.question.toString())
    if (marksAwarded < 0 || marksAwarded > question.marks) {
      throw createHttpError(400, `The score for a question must be between 0 and ${question.marks}.`)
    }
    question.awardedMarks = marksAwarded
    question.reviewStatus = 'graded'
  }
  return calculateAttemptScore(attempt)
}

export function getPendingReviewCount(attempt) {
  return attempt.questionSnapshots.filter((question) => question.reviewStatus === 'pending').length
}

export function getAnswerKeySelection() {
  return answerKeyFields
}
