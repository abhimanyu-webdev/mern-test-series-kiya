import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import PageHeader from "../../components/PageHeader"
import Pagination from "../../components/Pagination"
import { getAttemptReviews } from "../../services/adminApi"

const pageSize = 10

function formatDate(value) {
  return value
    ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value))
    : "Not submitted"
}

function AttemptReviewList() {
  const [query, setQuery] = useState("")
  const [search, setSearch] = useState("")
  const [attempts, setAttempts] = useState([])
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 0 })
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(query.trim())
      setPage(1)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [query])

  useEffect(() => {
    let active = true
    getAttemptReviews({ page, limit: pageSize, search })
      .then(({ data }) => {
        if (!active) return
        setAttempts(data.data.attempts)
        setPagination(data.pagination)
        setError("")
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || "Student test attempts could not be loaded.")
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [page, search])

  function handlePageChange(nextPage) {
    setLoading(true)
    setPage(nextPage)
  }

  return (
    <>
      <PageHeader
        title="Attempt reviews & results"
        description="View every submitted student test, its score, review progress, and result status."
        current="Attempt Reviews"
      />
      {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}
      <section className="admin-panel admin-review-panel">
        <div className="admin-review-toolbar">
          <div>
            <h2>Submitted attempts</h2>
            <p>Search student attempts and review their scores, outcomes, and result release status.</p>
          </div>
          <label className="admin-review-search">
            <span className="admin-sr-only">Search by test or student</span>
            <input value={query} onChange={(event) => { setLoading(true); setQuery(event.target.value) }} placeholder="Search test or student" />
          </label>
        </div>
        {loading ? (
          <div className="admin-loading"><span className="admin-spinner" /> Loading review queue...</div>
        ) : attempts.length ? (
          <>
            <div className="admin-table-scroll">
              <table className="admin-table admin-review-table">
                <thead>
                  <tr><th>Student</th><th>Test series</th><th>Submitted</th><th>Score</th><th>Outcome</th><th>Results</th><th /></tr>
                </thead>
                <tbody>
                  {attempts.map((attempt) => (
                    <tr key={attempt.id}>
                      <td><span className="admin-review-student"><strong>{attempt.student?.name || "Student"}</strong><small>{attempt.student?.email || "—"}</small></span></td>
                      <td><span className="admin-review-test"><strong>{attempt.testSeries.title}</strong><small>{attempt.testSeries.code}</small></span></td>
                      <td>{formatDate(attempt.submittedAt)}</td>
                      <td>
                        <span className="admin-review-test">
                          <strong>{attempt.score ?? "—"} / {attempt.maxScore}</strong>
                          {attempt.pendingReviewCount > 0 && <small>Provisional · {attempt.pendingReviewCount} answer{attempt.pendingReviewCount === 1 ? "" : "s"} pending</small>}
                        </span>
                      </td>
                      <td>
                        <span className={`admin-review-count${attempt.pendingReviewCount === 0 ? " admin-review-count--ready" : ""}`}>
                          {attempt.pendingReviewCount > 0
                            ? "Awaiting review"
                            : attempt.passed === null ? "—" : attempt.passed ? "Passed" : "Not passed"}
                        </span>
                      </td>
                      <td><span className={`admin-review-count${attempt.resultsReleased ? " admin-review-count--ready" : ""}`}>{attempt.resultsReleased ? "Released" : "Held"}</span></td>
                      <td>
                        <Link className="admin-button admin-button--subtle" to={`/admin/attempt-reviews/${attempt.id}`}>
                          {attempt.pendingReviewCount > 0 || !attempt.resultsReleased ? "Review" : "View result"}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              total={pagination.total}
              limit={pagination.limit}
              onPageChange={handlePageChange}
            />
          </>
        ) : (
          <div className="admin-empty-state">
            <span className="admin-empty-icon">✓</span>
            <h2>{search ? "No matching attempts" : "No submitted attempts yet"}</h2>
            <p>{search ? "Try a different test title, code, or student name." : "Submitted student tests and their results will appear here."}</p>
          </div>
        )}
      </section>
    </>
  )
}

export default AttemptReviewList
