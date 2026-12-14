import { useEffect, useState } from "react"
import { Link, useOutletContext } from "react-router-dom"
import { getAvailableTestSeries, getStudentAttempts } from "../studentApi"
import { getPublicCatalog } from "../../website/websiteApi"

const emptyCategories = {
  countries: [],
  grades: [],
  curriculums: [],
  subjects: [],
  topics: [],
}

const hierarchyFields = [
  { key: "country", label: "Country", categories: "countries", reset: ["grade", "curriculum", "subject", "topic"] },
  { key: "grade", label: "Grade", categories: "grades", parent: ["countryId", "country"], reset: ["curriculum", "subject", "topic"] },
  { key: "curriculum", label: "Curriculum", categories: "curriculums", parent: ["gradeId", "grade"], reset: ["subject", "topic"] },
  { key: "subject", label: "Subject", categories: "subjects", parent: ["curriculumId", "curriculum"], reset: ["topic"] },
  { key: "topic", label: "Test topic", categories: "topics", parent: ["subjectId", "subject"], reset: [] },
]

function getHierarchyOptions(field, categories, filters) {
  const options = categories[field.categories] || []
  if (!field.parent || !filters[field.parent[1]]) return options
  return options.filter((option) => option[field.parent[0]] === filters[field.parent[1]])
}

function formatDuration(minutes) {
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60
  return remainingMinutes ? `${hours} hr ${remainingMinutes} min` : `${hours} hr`
}

function StudentDashboard({ library = false }) {
  const { user } = useOutletContext()
  const [searchInput, setSearchInput] = useState("")
  const [query, setQuery] = useState("")
  const [filterValues, setFilterValues] = useState({})
  const [appliedFilters, setAppliedFilters] = useState({})
  const [testSeries, setTestSeries] = useState([])
  const [categories, setCategories] = useState(emptyCategories)
  const [categoriesLoading, setCategoriesLoading] = useState(library)
  const [categoriesError, setCategoriesError] = useState("")
  const [recentAttempts, setRecentAttempts] = useState([])
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 0 })
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const pageSize = library ? 9 : 4

  useEffect(() => {
    if (!library) return undefined
    let active = true
    getPublicCatalog({ page: 1, limit: 1 })
      .then(({ data }) => {
        if (active) {
          const nextCategories = data.data.categories || emptyCategories
          setCategories(Object.fromEntries(
            Object.entries(nextCategories).map(([key, records]) => [key, records.filter((record) => record.testCount > 0)]),
          ))
        }
      })
      .catch((requestError) => {
        if (active) setCategoriesError(requestError.response?.data?.message || "Test hierarchy filters could not be loaded.")
      })
      .finally(() => {
        if (active) setCategoriesLoading(false)
      })
    return () => {
      active = false
    }
  }, [library])

  useEffect(() => {
    let active = true
    const hierarchyFilters = library
      ? Object.fromEntries(Object.entries(appliedFilters).filter(([, value]) => value))
      : {}
    const requests = [
      getAvailableTestSeries({
        page,
        limit: pageSize,
        search: library ? query.trim() : "",
        ...hierarchyFilters,
      }),
    ]
    if (!library) requests.push(getStudentAttempts({ page: 1, limit: 5 }))

    Promise.all(requests)
      .then(([testResponse, attemptResponse]) => {
        if (!active) return
        setTestSeries(testResponse.data.data.testSeries)
        setPagination(testResponse.data.pagination)
        setRecentAttempts(attemptResponse?.data.data.attempts || [])
        setError("")
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || "Tests could not be loaded.")
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [appliedFilters, library, page, pageSize, query])

  function updateFilter(key, value) {
    const field = hierarchyFields.find((item) => item.key === key)
    setFilterValues((current) => {
      const updated = { ...current, [key]: value }
      for (const dependent of field?.reset || []) updated[dependent] = ""
      return updated
    })
  }

  function applyFilters(event) {
    event.preventDefault()
    setLoading(true)
    setQuery(searchInput.trim())
    setAppliedFilters({ ...filterValues })
    setPage(1)
  }

  function changePage(nextPage) {
    setLoading(true)
    setPage(nextPage)
  }

  const hasActiveFilters = Boolean(query || Object.values(appliedFilters).some(Boolean))

  return (
    <main className="student-content">
      {library ? (
        <section className="student-welcome student-welcome--compact student-library-welcome">
          <div>
            <span className="student-eyebrow">PRACTICE & PROGRESS</span>
            <h1>Find your next test</h1>
            <p>Browse available assessments and build confidence one test at a time.</p>
          </div>
          <span className="student-library-count">{pagination.total} {pagination.total === 1 ? "test" : "tests"}</span>
        </section>
      ) : (
        <section className="student-dashboard-hero">
          <span className="student-dashboard-kicker"><span aria-hidden="true" /> YOUR LEARNING SPACE</span>
          <h1>Welcome, {user.name}</h1>
          <p>
            {pagination.total
              ? `You have ${pagination.total} ${pagination.total === 1 ? "test" : "tests"} ready to explore.`
              : "Your learning journey starts here. New tests will appear as they become available."}
          </p>
        </section>
      )}

      {(error || categoriesError) && <p className="student-notice student-notice--error" role="alert">{error || categoriesError}</p>}

      {library && (
        <form className="student-library-filters" aria-label="Filter test series" onSubmit={applyFilters}>
          <label className="student-search student-library-search">
            <span className="student-sr-only">Search test name or code</span>
            <input
              type="search"
              maxLength={100}
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search test name or code..."
            />
          </label>
          {hierarchyFields.map((field) => (
            <label className="student-filter-select" key={field.key}>
              <span>{field.label}</span>
              <select
                value={filterValues[field.key] || ""}
                onChange={(event) => updateFilter(field.key, event.target.value)}
                disabled={categoriesLoading || Boolean(field.parent && !filterValues[field.parent[1]])}
              >
                <option value="">{field.key === "country" ? "All countries" : `All ${field.label.toLowerCase()}s`}</option>
                {getHierarchyOptions(field, categories, filterValues).map((option) => (
                  <option value={option.id} key={option.id}>{option.displayName || option.name}</option>
                ))}
              </select>
            </label>
          ))}
          <button className="student-button student-button--primary student-filter-submit" type="submit" disabled={categoriesLoading}>
            Search
          </button>
        </form>
      )}

      <section className={`student-section${library ? "" : " student-dashboard-tests"}`}>
        <div className="student-section-heading">
          <div>
            <span className="student-eyebrow">{library ? "YOUR CATALOG" : "READY WHEN YOU ARE"}</span>
            <h2>{library ? "Available test series" : "Available tests"} <span className="student-count-badge">{pagination.total}</span></h2>
            <p>{library ? "Choose a test series to start practising." : "Pick up a test whenever you are ready."}</p>
          </div>
          {!library && (
            <Link className="student-section-view-all" to="/student/library">View all <span aria-hidden="true">→</span></Link>
          )}
        </div>

        {loading ? (
          <div className={library ? "student-card-grid" : "student-dashboard-test-list"} aria-label="Loading available tests">
            {[1, 2, 3].map((item) => <div className="student-test-skeleton" key={item} />)}
          </div>
        ) : testSeries.length ? (
          <>
            <div className={library ? "student-card-grid" : "student-dashboard-test-list"}>
              {testSeries.map((series, index) => (
                library ? (
                  <StudentLibraryCard key={series._id} series={series} colorIndex={index} />
                ) : (
                  <article className="student-dashboard-test-row" key={series._id}>
                    <span className="student-dashboard-test-icon" aria-hidden="true">▤</span>
                    <div className="student-dashboard-test-info">
                      <strong>{series.title}</strong>
                      <span>{series.topic?.subject?.name || "Subject"} · {series.topic?.name || "Practice test"} · {formatDuration(series.durationMinutes)} · {series.tokenCost ?? series.totalQuestions} tokens</span>
                    </div>
                    {series.hasAttempt ? (
                      <Link className="student-button student-button--primary" to={`/student/attempts/${series.previousAttempt.id}`}>
                        {series.previousAttempt.status === "in_progress" ? "Resume test" : "View attempt"} <span aria-hidden="true">→</span>
                      </Link>
                    ) : (
                      <Link className="student-button student-button--primary" to={`/student/tests/${series._id}`}>
                        View details <span aria-hidden="true">→</span>
                      </Link>
                    )}
                  </article>
                )
              ))}
            </div>
            {pagination.totalPages > 1 && (
              <div className="student-pagination">
                <span>{pagination.total} available test{pagination.total === 1 ? "" : "s"}</span>
                <div>
                  <button type="button" onClick={() => changePage(Math.max(1, page - 1))} disabled={page <= 1}>Previous</button>
                  <span>Page {page} of {pagination.totalPages}</span>
                  <button type="button" onClick={() => changePage(Math.min(pagination.totalPages, page + 1))} disabled={page >= pagination.totalPages}>Next</button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="student-empty-state">
            <span aria-hidden="true">✦</span>
            <h3>{hasActiveFilters ? "No matching tests" : "No tests available right now"}</h3>
            <p>{hasActiveFilters ? "Try changing the search or selected hierarchy filters." : "Published tests will appear here when they are open for students."}</p>
            {!library && <Link className="student-button student-button--secondary" to="/student/library">Browse test library</Link>}
          </div>
        )}
      </section>

      {!library && (
        <section className="student-section student-recent-section">
          <div className="student-section-heading">
            <div><h2>Recent attempts</h2><p>Your latest test activity and results.</p></div>
            <Link to="/student/attempts">View all <span aria-hidden="true">→</span></Link>
          </div>
          {!loading && recentAttempts.length ? (
            <div className="student-attempt-list">
              {recentAttempts.map((attempt) => (
                <Link className="student-attempt-row" key={attempt.id} to={`/student/attempts/${attempt.id}`}>
                  <span><strong>{attempt.testSeries.title}</strong><small>{attempt.testSeries.code} · {attempt.status.replaceAll("_", " ")}</small></span>
                  <span className="student-attempt-score">
                    {attempt.resultsReleased && attempt.score !== null ? `${attempt.score} / ${attempt.maxScore}` : "Results pending"}
                  </span>
                </Link>
              ))}
            </div>
          ) : !loading ? (
            <div className="student-empty-compact"><p>Your submitted tests will appear here.</p></div>
          ) : null}
        </section>
      )}
    </main>
  )
}

function StudentLibraryCard({ series, colorIndex }) {
  const country = series.topic?.subject?.curriculum?.grade?.country
  const grade = series.topic?.subject?.curriculum?.grade
  const curriculum = series.topic?.subject?.curriculum
  const subject = series.topic?.subject
  const palette = getCardPalette(colorIndex)
  const action = series.hasAttempt ? (
    <Link className="student-library-card-action" to={`/student/attempts/${series.previousAttempt.id}`}>
      {series.previousAttempt.status === "in_progress" ? "Resume test" : "View attempt"} <span aria-hidden="true">→</span>
    </Link>
  ) : (
    <Link className="student-library-card-action" to={`/student/tests/${series._id}`}>
      View test details <span aria-hidden="true">→</span>
    </Link>
  )

  return (
    <article
      className="student-library-card"
      style={{ "--student-card-start": palette.start, "--student-card-end": palette.end }}
    >
      <div className="student-library-card-cover">
        <span className="student-library-card-type">{formatTestType(series.testType)}</span>
        <span className="student-library-card-watermark" aria-hidden="true">{series.title.slice(0, 1)}</span>
        <h3>{series.title}</h3>
      </div>
      <div className="student-library-card-content">
        <div className="student-library-country"><span aria-hidden="true">⌖</span>{country?.name || "Country unavailable"}</div>
        <div className="student-library-tags">
          {[grade?.name, curriculum?.name, subject?.name, series.topic?.name].filter(Boolean).map((tag) => (
            <span key={tag}>{tag}</span>
          ))}
        </div>
        <div className="student-library-facts">
          <span><span aria-hidden="true">◷</span> {formatDuration(series.durationMinutes)}</span>
          <span><span aria-hidden="true">☷</span> {series.totalQuestions} questions</span>
          <span><span aria-hidden="true">◇</span> {series.tokenCost ?? series.totalQuestions} tokens</span>
        </div>
        {series.hasAttempt && (
          <p className="student-library-attempt-state">
            {series.previousAttempt.status === "in_progress" ? "You have an attempt in progress." : "Your attempt is already submitted."}
          </p>
        )}
        {action}
      </div>
    </article>
  )
}

function formatTestType(value) {
  return {
    practice_test: "Practice Test",
    mock_test: "Mock Test",
    assessment: "Assessment",
    exam: "Exam",
  }[value] || value.replaceAll("_", " ")
}

function getCardPalette(index) {
  const palettes = [
    { start: "#c7842d", end: "#e1a34b" },
    { start: "#527e8e", end: "#80a5b1" },
    { start: "#ad5c83", end: "#d07fa1" },
    { start: "#68846a", end: "#8da58b" },
  ]
  return palettes[index % palettes.length]
}

export default StudentDashboard
