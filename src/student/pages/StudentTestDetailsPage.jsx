import { useEffect, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { getAvailableTestSeriesById, startTestAttempt } from "../studentApi"

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value))
}

function StudentTestDetailsPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [series, setSeries] = useState(null)
  const [loadedId, setLoadedId] = useState("")
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    let active = true
    getAvailableTestSeriesById(id)
      .then(({ data }) => {
        if (!active) return
        setSeries(data.data.testSeries)
        setError("")
        setLoadedId(id)
      })
      .catch((requestError) => {
        if (!active) return
        setError(requestError.response?.data?.message || "Test details could not be loaded.")
        setLoadedId(id)
      })
    return () => {
      active = false
    }
  }, [id])

  async function startAttempt() {
    setStarting(true)
    setError("")
    try {
      const { data } = await startTestAttempt(id)
      navigate(`/student/attempts/${data.data.attempt.id}`)
    } catch (requestError) {
      setError(requestError.response?.data?.message || "This test could not be started.")
      setStarting(false)
    }
  }

  if (loadedId !== id) return <main className="student-content"><p className="student-loading-inline">Loading test details...</p></main>

  return (
    <main className="student-content student-details-page">
      <Link className="student-back-link" to="/student">← Back to available tests</Link>
      {error && <p className="student-notice student-notice--error" role="alert">{error}</p>}
      {!series ? (
        <div className="student-empty-state"><h2>Test unavailable</h2><p>This test is no longer available.</p></div>
      ) : (
        <article className="student-detail-card">
          <header className="student-detail-hero">
            <div className="student-detail-hero-content">
              <span className="student-detail-kicker">
                {series.testType.replaceAll("_", " ")} <i /> {series.difficulty}
              </span>
              <h1>{series.title}</h1>
              <p className="student-detail-code">{series.code}</p>
              <span className="student-detail-hero-note">Learn with focus. Practice with confidence.</span>
            </div>
          </header>
          <div className="student-detail-body">
            <div className="student-detail-main">
              <div className="student-test-facts student-detail-facts">
                <div className="student-detail-stat">
                  <span>Questions</span>
                  <strong>{series.totalQuestions}</strong>
                </div>
                <div className="student-detail-stat">
                  <span>Token cost</span>
                  <strong>{series.tokenCost ?? series.totalQuestions} tokens</strong>
                </div>
                <div className="student-detail-stat">
                  <span>Total marks</span>
                  <strong>{series.totalMarks}</strong>
                </div>
                <div className="student-detail-stat">
                  <span>Passing marks</span>
                  <strong>{series.passingMarks}</strong>
                </div>
                <div className="student-detail-stat">
                  <span>Time limit</span>
                  <strong>{series.durationMinutes} min</strong>
                </div>
                <div className="student-detail-stat">
                  <span>Question bank</span>
                  <strong>{series.activeQuestionCount} active</strong>
                </div>
              </div>
              {series.instructions && (
                <section className="student-instructions">
                  <span className="student-instructions-label">BEFORE YOU BEGIN</span>
                  <h2>Test instructions</h2>
                  <p>{series.instructions}</p>
                </section>
              )}
              {series.startDate && <p className="student-availability">Opens: {formatDate(series.startDate)}</p>}
              {series.endDate && <p className="student-availability">Closes: {formatDate(series.endDate)}</p>}
            </div>
            <aside className="student-detail-start-panel">
              <span className={`student-detail-ready${!series.canStart && !series.previousAttempt ? " student-detail-ready--waiting" : ""}`}>
                <i />
                {series.previousAttempt ? "Your attempt is saved" : series.canStart ? "Ready when you are" : "Almost ready"}
              </span>
              <h2>{series.previousAttempt ? "Continue your learning" : "Ready to begin?"}</h2>
              <p>
                {series.previousAttempt
                  ? "You have already used your attempt for this test."
                  : `You'll have ${series.durationMinutes} minutes to complete ${series.totalQuestions} questions.`}
              </p>
              {series.previousAttempt ? (
                <Link className="student-button student-button--primary student-detail-start-button" to={`/student/attempts/${series.previousAttempt.id}`}>
                  {series.previousAttempt.status === "in_progress" ? "Resume test" : "View attempt"}
                </Link>
              ) : (
                <>
                  {!series.canStart && <p className="student-test-not-ready">This test needs more active questions before it can begin.</p>}
                  <button className="student-button student-button--primary student-detail-start-button" type="button" onClick={startAttempt} disabled={!series.canStart || starting}>
                    {starting ? "Starting test..." : `Start test · ${series.tokenCost ?? series.totalQuestions} tokens`}
                  </button>
                </>
              )}
              <small>{series.previousAttempt ? "Resuming won't charge tokens again." : "Tokens are deducted when you start."}</small>
            </aside>
          </div>
        </article>
      )}
    </main>
  )
}

export default StudentTestDetailsPage
