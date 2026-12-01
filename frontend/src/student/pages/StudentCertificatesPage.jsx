import { useEffect, useState } from "react"
import { Link, useOutletContext } from "react-router-dom"
import { downloadCertificate } from "../certificatePdf"
import { getStudentAttempts } from "../studentApi"
import useSiteSettings from "../../services/useSiteSettings"

const pageSize = 50

function formatCompletionDate(attempt) {
  const date = attempt.submittedAt || attempt.startedAt
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(date))
}

function isCertificateReady(attempt) {
  return attempt.status !== "in_progress" && attempt.resultsReleased && attempt.scoreIsFinal
}

function StudentCertificatesPage() {
  const { user } = useOutletContext()
  const { settings } = useSiteSettings()
  const [attempts, setAttempts] = useState([])
  const [pagination, setPagination] = useState(null)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [downloadingId, setDownloadingId] = useState("")
  const [error, setError] = useState("")

  useEffect(() => {
    let active = true
    getStudentAttempts({ page, limit: pageSize })
      .then(({ data }) => {
        if (!active) return
        setAttempts(data.data.attempts)
        setPagination(data.pagination)
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || "Your test history could not be loaded.")
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [page])

  function goToPage(nextPage) {
    setLoading(true)
    setError("")
    setPage(nextPage)
  }

  async function handleDownload(attempt) {
    setDownloadingId(attempt.id)
    setError("")
    try {
      await downloadCertificate(attempt, user, settings)
    } catch (downloadError) {
      setError(downloadError.message || "The certificate PDF could not be downloaded.")
    } finally {
      setDownloadingId("")
    }
  }

  return (
    <main className="student-content student-certificates">
      <section className="student-welcome student-welcome--compact">
        <div>
          <span className="student-eyebrow">YOUR ACHIEVEMENTS</span>
          <h1>Certificates</h1>
          <p>Download a branded certificate for every test with a final result.</p>
        </div>
        <Link className="student-button student-button--secondary" to="/student/attempts">View test history</Link>
      </section>

      {error && <p className="student-notice student-notice--error" role="alert">{error}</p>}
      {loading ? <p className="student-loading-inline">Loading your certificates...</p> : attempts.length ? (
        <div className="student-certificate-list">
          {attempts.map((attempt) => {
            const ready = isCertificateReady(attempt)
            const scoreAvailable = attempt.resultsReleased && attempt.score !== null
            return (
              <article className="student-certificate-card" key={attempt.id}>
                <span className={`student-certificate-icon${ready ? " student-certificate-icon--ready" : ""}`} aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M7 3h10v13H7zM9 7h6M9 10h6" />
                    <path d="m9 16-2 5 5-2 5 2-2-5" />
                  </svg>
                </span>
                <div className="student-certificate-info">
                  <span className={`student-certificate-status${ready ? " student-certificate-status--ready" : ""}`}>
                    {ready ? "Ready to download" : attempt.status === "in_progress" ? "In progress" : "Final result pending"}
                  </span>
                  <h2>{attempt.testSeries.title}</h2>
                  <p>{attempt.testSeries.code} <span aria-hidden="true">·</span> Completed {formatCompletionDate(attempt)}</p>
                </div>
                <div className="student-certificate-action">
                  <strong>{scoreAvailable ? `${attempt.score} / ${attempt.maxScore}` : "Score pending"}</strong>
                  {ready ? (
                    <button
                      className="student-button student-button--primary"
                      type="button"
                      onClick={() => handleDownload(attempt)}
                      disabled={downloadingId === attempt.id}
                    >
                      {downloadingId === attempt.id ? "Preparing PDF..." : "Download PDF"}
                    </button>
                  ) : (
                    <Link to={`/student/attempts/${attempt.id}`}>View attempt</Link>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      ) : error ? null : (
        <div className="student-empty-state">
          <span aria-hidden="true">◇</span>
          <h2>No test certificates yet</h2>
          <p>After you complete a test and its final result is released, your certificate will be available here.</p>
          <Link className="student-button student-button--primary" to="/student/library">Browse tests</Link>
        </div>
      )}

      {pagination?.totalPages > 1 && (
        <nav className="student-certificate-pagination" aria-label="Certificate pages">
          <button
            className="student-button student-button--secondary"
            type="button"
            onClick={() => goToPage(Math.max(1, page - 1))}
            disabled={page === 1 || loading}
          >
            Previous
          </button>
          <span>Page {page} of {pagination.totalPages}</span>
          <button
            className="student-button student-button--secondary"
            type="button"
            onClick={() => goToPage(Math.min(pagination.totalPages, page + 1))}
            disabled={page === pagination.totalPages || loading}
          >
            Next
          </button>
        </nav>
      )}
    </main>
  )
}

export default StudentCertificatesPage
