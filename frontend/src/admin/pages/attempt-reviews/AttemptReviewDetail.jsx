import { useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"
import PageHeader from "../../components/PageHeader"
import useAdminPermissions from "../../hooks/useAdminPermissions"
import resolveAssetUrl from "../../../services/assetUrl"
import {
  getAttemptReview,
  gradeAttemptReview,
  releaseAttemptReviewResults,
} from "../../services/adminApi"

function formatResponse(question) {
  if (question.questionType === "single_choice" || question.questionType === "multiple_choice") {
    return question.response.selectedOptionIndexes.map((index) => {
      const option = question.options[index]
      return typeof option === "string" ? option : option?.text || (option?.image ? "Image answer" : "")
    }).filter(Boolean).join(", ") || "No answer"
  }
  return question.response.answerText || "No answer"
}

function formatDate(value) {
  return value
    ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value))
    : "—"
}

function AttemptReviewDetail() {
  const { can } = useAdminPermissions()
  const { id } = useParams()
  const [attempt, setAttempt] = useState(null)
  const [grades, setGrades] = useState({})
  const [loading, setLoading] = useState(true)
  const [savingGrades, setSavingGrades] = useState(false)
  const [releasing, setReleasing] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  useEffect(() => {
    let active = true
    getAttemptReview(id)
      .then(({ data }) => {
        if (!active) return
        setAttempt(data.data.attempt)
        setGrades(Object.fromEntries(data.data.attempt.questions
          .filter((question) => question.reviewStatus === "pending")
          .map((question) => [question.id, ""])))
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || "Attempt details could not be loaded.")
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id])

  async function saveGrades(event) {
    event.preventDefault()
    const pending = attempt.questions.filter((question) => question.reviewStatus === "pending")
    if (pending.some((question) => grades[question.id] === "" || !Number.isFinite(Number(grades[question.id])))) {
      setError("Enter a valid mark for every pending written answer.")
      return
    }
    setSavingGrades(true)
    setError("")
    setNotice("")
    try {
      const payload = pending.map((question) => ({
        questionId: question.id,
        marksAwarded: Number(grades[question.id]),
      }))
      const { data } = await gradeAttemptReview(id, payload)
      setAttempt(data.data.attempt)
      setNotice(data.message || "Written answers graded successfully.")
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Grades could not be saved.")
    } finally {
      setSavingGrades(false)
    }
  }

  async function releaseResults() {
    setReleasing(true)
    setError("")
    setNotice("")
    try {
      const { data } = await releaseAttemptReviewResults(id)
      setAttempt(data.data.attempt)
      setNotice(data.message || "Results released successfully.")
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Results could not be released.")
    } finally {
      setReleasing(false)
    }
  }

  if (loading) return <div className="admin-loading"><span className="admin-spinner" /> Loading attempt...</div>
  if (!attempt) {
    return <><PageHeader title="Attempt review" description="Review a student's submitted attempt." current="Attempt Review" /><p className="admin-notice admin-notice--error" role="alert">{error || "Attempt not found."}</p><Link className="admin-button admin-button--subtle" to="/admin/attempt-reviews">Back to attempts</Link></>
  }

  const pendingQuestions = attempt.questions.filter((question) => question.reviewStatus === "pending")

  return (
    <>
      <PageHeader
        title="Attempt review"
        description={`${attempt.testSeries.title} · ${attempt.testSeries.code}`}
        current="Attempt Review"
        action={<Link className="admin-button admin-button--subtle" to="/admin/attempt-reviews">Back to attempts</Link>}
      />
      {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}
      {notice && <p className="admin-notice admin-notice--success" role="status">{notice}</p>}

      <section className="admin-panel admin-review-summary">
        <div><span>Student</span><strong>{attempt.student?.name || "Student"}</strong><small>{attempt.student?.email || "—"}</small></div>
        <div><span>Submitted</span><strong>{formatDate(attempt.submittedAt)}</strong></div>
        <div>
          <span>Current score</span>
          <strong>{attempt.score} / {attempt.maxScore}</strong>
          <small>{attempt.resultsReleased ? "Released to student" : "Held from student"}</small>
        </div>
        <div><span>Review status</span><strong>{attempt.pendingReviewCount ? `${attempt.pendingReviewCount} pending` : "Ready"}</strong></div>
      </section>

      <form className="admin-review-detail" onSubmit={saveGrades}>
        {attempt.questions.map((question, index) => {
          const isPending = question.reviewStatus === "pending"
          const correctAnswer = question.questionType === "single_choice" || question.questionType === "multiple_choice"
            ? question.correctOptionIndexes.map((optionIndex) => {
              const option = question.options[optionIndex]
              return typeof option === "string" ? option : option?.text || (option?.image ? "Image answer" : "")
            }).filter(Boolean).join(", ")
            : question.questionType === "fill_blanks"
              ? question.acceptedAnswers.join(", ")
              : question.correctAnswer || question.modelAnswer
          return (
            <article className="admin-panel admin-review-question" key={question.id}>
              <header>
                <span>Question {index + 1} · {question.questionType.replaceAll("_", " ")}</span>
                <strong>{question.marks} marks</strong>
              </header>
              {question.questionText && <h2>{question.questionText}</h2>}
              {question.questionImage && <img className="admin-review-image" src={resolveAssetUrl(question.questionImage)} alt="Question visual" />}
              <div className="admin-review-answer">
                <span>Student response</span>
                <p>{formatResponse(question)}</p>
              </div>
              {isPending && correctAnswer && (
                <div className="admin-review-answer admin-review-model-answer">
                  <span>Reference answer</span>
                  <p>{correctAnswer}</p>
                </div>
              )}
              <footer>
                {isPending && can("attemptReviews.grade") ? (
                  <label>
                    <span>Marks awarded (0–{question.marks})</span>
                    <input
                      type="number"
                      min="0"
                      max={question.marks}
                      step="0.01"
                      value={grades[question.id] ?? ""}
                      onChange={(event) => setGrades((current) => ({ ...current, [question.id]: event.target.value }))}
                      required
                    />
                  </label>
                ) : isPending ? (
                  <span className="admin-review-graded">Awaiting grading</span>
                ) : (
                  <span className="admin-review-graded">Graded: {question.awardedMarks} / {question.marks}</span>
                )}
              </footer>
            </article>
          )
        })}
        <div className="admin-review-actions">
          {pendingQuestions.length > 0 && can("attemptReviews.grade") && (
            <button className="admin-button admin-button--primary" type="submit" disabled={savingGrades}>
              {savingGrades ? "Saving grades..." : `Save ${pendingQuestions.length} grade${pendingQuestions.length === 1 ? "" : "s"}`}
            </button>
          )}
          {attempt.pendingReviewCount === 0 && !attempt.resultsReleased && can("attemptReviews.release") && (
            <button className="admin-button admin-button--primary" type="button" onClick={releaseResults} disabled={releasing}>
              {releasing ? "Releasing..." : "Release results to student"}
            </button>
          )}
          {attempt.resultsReleased && <span className="admin-review-released">Results are released to the student.</span>}
        </div>
      </form>
    </>
  )
}

export default AttemptReviewDetail
