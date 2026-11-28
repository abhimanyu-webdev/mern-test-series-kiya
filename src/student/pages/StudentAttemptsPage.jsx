import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { getStudentAttempts } from "../studentApi"

function StudentAttemptsPage() {
  const [attempts, setAttempts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    let active = true
    getStudentAttempts({ page: 1, limit: 50 })
      .then(({ data }) => {
        if (active) setAttempts(data.data.attempts)
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || "Your attempts could not be loaded.")
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <main className="student-content">
      <section className="student-welcome student-welcome--compact">
        <div><span className="student-eyebrow">TEST HISTORY</span><h1>My attempts</h1><p>Review your in-progress tests and submitted results.</p></div>
        <Link className="student-button student-button--secondary" to="/student">Browse tests</Link>
      </section>
      {error && <p className="student-notice student-notice--error" role="alert">{error}</p>}
      {loading ? <p className="student-loading-inline">Loading your attempts...</p> : attempts.length ? (
        <div className="student-history-list">
          {attempts.map((attempt) => (
            <article className="student-history-card" key={attempt.id}>
              <div>
                <span className={`student-attempt-status student-attempt-status--${attempt.status}`}>{attempt.status.replaceAll("_", " ")}</span>
                <h2>{attempt.testSeries.title}</h2>
                <p>{attempt.testSeries.code} · Started {new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(attempt.startedAt))}</p>
                {attempt.pendingReviewCount > 0 && <small>{attempt.pendingReviewCount} written answer{attempt.pendingReviewCount === 1 ? "" : "s"} awaiting review</small>}
              </div>
              <div className="student-history-score">
                <strong>{attempt.resultsReleased && attempt.score !== null ? `${attempt.score} / ${attempt.maxScore}` : "Results pending"}</strong>
                {!attempt.scoreIsFinal && attempt.resultsReleased && <small>Provisional</small>}
                <Link to={`/student/attempts/${attempt.id}`}>
                  {attempt.status === "in_progress" ? "Resume test" : "View attempt"}
                </Link>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="student-empty-state"><span aria-hidden="true">⌁</span><h2>No attempts yet</h2><p>When you start a test, it will appear here.</p><Link className="student-button student-button--primary" to="/student">Browse available tests</Link></div>
      )}
    </main>
  )
}

export default StudentAttemptsPage
