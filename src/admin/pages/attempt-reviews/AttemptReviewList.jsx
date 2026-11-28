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
        if (active) setError(requestError.response?.data?.message || "Attempt reviews could not be loaded.")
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
        title="Attempt reviews"
        description="Review written responses and release results that are being held."
        current="Attempt Reviews"
      />
      {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}
      <section className="admin-panel admin-review-panel">
        <div className="admin-review-toolbar">
          <div>
            <h2>Review queue</h2>
            <p>Submitted attempts requiring grading or result release.</p>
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
                  <tr><th>Student</th><th>Test series</th><th>Submitted</th><th>Written answers</th><th>Result</th><th /></tr>
                </thead>
                <tbody>
                  {attempts.map((attempt) => (
                    <tr key={attempt.id}>
                      <td><span className="admin-review-student"><strong>{attempt.student?.name || "Student"}</strong><small>{attempt.student?.email || "—"}</small></span></td>
                      <td><span className="admin-review-test"><strong>{attempt.testSeries.title}</strong><small>{attempt.testSeries.code}</small></span></td>
                      <td>{formatDate(attempt.submittedAt)}</td>
                      <td><span className={`admin-review-count${attempt.pendingReviewCount ? "" : " admin-review-count--ready"}`}>{attempt.pendingReviewCount} pending</span></td>
                      <td>{attempt.resultsReleased ? "Released" : "Held"}</td>
                      <td><Link className="admin-button admin-button--subtle" to={`/admin/attempt-reviews/${attempt.id}`}>Review</Link></td>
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
            <h2>{search ? "No matching attempts" : "Review queue is clear"}</h2>
            <p>{search ? "Try a different test title, code, or student name." : "Attempts needing written grading or result release will appear here."}</p>
          </div>
        )}
      </section>
    </>
  )
}

export default AttemptReviewList
