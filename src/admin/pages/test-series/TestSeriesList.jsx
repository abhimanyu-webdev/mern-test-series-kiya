import { useEffect, useState } from "react"
import { Link, useOutletContext } from "react-router-dom"
import ConfirmDeleteModal from "../../components/ConfirmDeleteModal"
import DataTable from "../../components/DataTable"
import FilterBar from "../../components/FilterBar"
import PageHeader from "../../components/PageHeader"
import Pagination from "../../components/Pagination"
import SearchBar from "../../components/SearchBar"
import StatusBadge from "../../components/StatusBadge"
import useAdminHierarchyOptions from "../../hooks/useAdminHierarchyOptions"
import useAdminPermissions from "../../hooks/useAdminPermissions"
import AssignTestToStudentModal from "./AssignTestToStudentModal"
import { deleteTestSeries, getTestSeries } from "../../services/adminApi"

const pageSize = 10
const testTypeNames = {
  practice_test: "Practice test",
  mock_test: "Mock test",
  assessment: "Assessment",
  exam: "Exam",
}
const libraryCardPalettes = [
  { start: "#c7842d", end: "#e1a34b" },
  { start: "#527e8e", end: "#80a5b1" },
  { start: "#ad5c83", end: "#d07fa1" },
  { start: "#68846a", end: "#8da58b" },
]
const hierarchyFields = [
  { key: "country", label: "Country", options: "countries", reset: ["grade", "curriculum", "subject", "topic"] },
  { key: "grade", label: "Grade", options: "grades", parent: "country", reset: ["curriculum", "subject", "topic"] },
  { key: "curriculum", label: "Curriculum", options: "curriculums", parent: "grade", reset: ["subject", "topic"] },
  { key: "subject", label: "Subject", options: "subjects", parent: "curriculum", reset: ["topic"] },
  { key: "topic", label: "Test topic", options: "topics", parent: "subject", reset: [] },
]

function getAssignmentUnavailableReason(item) {
  if (item.status !== "published") return "Publish this test series before assigning it."
  if (item.activeQuestionCount < item.totalQuestions) return "Add enough active questions before assigning this test."
  const now = Date.now()
  if (item.startDate && new Date(item.startDate).getTime() > now) return "This test is not open yet."
  if (item.endDate && new Date(item.endDate).getTime() < now) return "This test is no longer available."
  return ""
}

function TestSeriesList({ libraryView = false }) {
  const { can } = useAdminPermissions()
  const { basePath = "/admin" } = useOutletContext() || {}
  const seriesPath = `${basePath}/test-series`
  const [records, setRecords] = useState([])
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 0 })
  const [query, setQuery] = useState("")
  const [search, setSearch] = useState("")
  const [hierarchy, setHierarchy] = useState({ country: "", grade: "", curriculum: "", subject: "", topic: "" })
  const [difficultyLevel, setDifficultyLevel] = useState("")
  const [setNumber, setSetNumber] = useState("")
  const [page, setPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [recordToDelete, setRecordToDelete] = useState(null)
  const [seriesToAssign, setSeriesToAssign] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const options = useAdminHierarchyOptions(hierarchy)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(query.trim())
      setPage(1)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [query])

  useEffect(() => {
    let active = true
    const hierarchyFilters = Object.fromEntries(Object.entries(hierarchy).filter(([, value]) => value))
    getTestSeries({
      page,
      limit: pageSize,
      search,
      ...hierarchyFilters,
      ...(difficultyLevel ? { difficultyLevel } : {}),
      ...(setNumber ? { setNumber } : {}),
      sortBy: "createdAt",
      sortOrder: "desc",
    })
      .then(({ data }) => {
        if (!active) return
        setRecords(data.data.testSeries)
        setPagination(data.pagination)
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || "Test series could not be loaded.")
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [hierarchy, difficultyLevel, setNumber, page, search, refreshKey])

  function beginLoading() {
    setError("")
    setLoading(true)
  }

  function updateHierarchy(key, value) {
    const field = hierarchyFields.find((item) => item.key === key)
    setError("")
    setLoading(true)
    setPage(1)
    setHierarchy((current) => ({
      ...current,
      [key]: value,
      ...Object.fromEntries((field?.reset || []).map((dependent) => [dependent, ""])),
    }))
  }

  async function confirmDelete() {
    if (!recordToDelete) return
    setDeleting(true)
    setError("")
    try {
      await deleteTestSeries(recordToDelete._id)
      setNotice(`${recordToDelete.title} deleted successfully.`)
      setRecordToDelete(null)
      setLoading(true)
      setPage((current) => Math.min(current, Math.max(1, pagination.totalPages - 1)))
      setRefreshKey((current) => current + 1)
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Test series could not be deleted.")
      setRecordToDelete(null)
    } finally {
      setDeleting(false)
    }
  }

  function finishAssignment(student) {
    setNotice(`${seriesToAssign.title} assigned to ${student.name}. They must complete it before starting other tests.`)
    setSeriesToAssign(null)
  }

  function renderSeriesActions(item) {
    return (
      <div className={`admin-row-actions${libraryView ? " admin-library-actions" : ""}`}>
        <Link to={`${seriesPath}/${item._id}/view`}>View</Link>
        {can("testSeries.update") && <Link to={`${seriesPath}/${item._id}/edit`}>Edit</Link>}
        {can("students.view") && can("students.update") && (
          <button
            type="button"
            className="admin-row-action--token"
            disabled={Boolean(getAssignmentUnavailableReason(item))}
            title={getAssignmentUnavailableReason(item) || "Assign this test series to a student"}
            onClick={() => {
              setError("")
              setNotice("")
              setSeriesToAssign(item)
            }}
          >
            Assign test
          </button>
        )}
        {can("testSeries.delete") && <button type="button" className="admin-row-action--danger" onClick={() => setRecordToDelete(item)} aria-label={`Delete ${item.title}`}>Delete</button>}
      </div>
    )
  }

  const columns = [
    {
      key: "title",
      label: "Test series",
      render: (item) => (
        <div className="admin-grade-name">
          <span className="admin-grade-mark">T</span>
          <span><strong>{item.title}</strong><small>{item.code}</small></span>
        </div>
      ),
    },
    { key: "country", label: "Country", render: (item) => item.topic?.subject?.curriculum?.grade?.country?.name || "—" },
    { key: "topic", label: "Topic", render: (item) => item.topic?.name || "Topic unavailable" },
    { key: "grade", label: "Grade", render: (item) => item.topic?.subject?.curriculum?.grade?.name || "—" },
    { key: "curriculum", label: "Curriculum", render: (item) => item.topic?.subject?.curriculum?.name || "—" },
    { key: "subject", label: "Subject", render: (item) => item.topic?.subject?.name || "—" },
    { key: "difficultyLevel", label: "Level / set", render: (item) => item.difficultyLevel ? `${item.difficultyLevel} · Set ${item.setNumber}` : "Legacy" },
    { key: "testType", label: "Type", render: (item) => testTypeNames[item.testType] },
    {
      key: "questionCount",
      label: "Questions",
      render: (item) => item.difficultyLevel
        ? `${item.difficultyLevel}: ${item.questionCount}/${item.totalQuestions} questions (${item.activeQuestionCount} active)`
        : `${item.questionCount} questions (${item.activeQuestionCount}/${item.totalQuestions} active)`,
    },
    { key: "status", label: "Status", render: (item) => <StatusBadge status={item.status} /> },
    { key: "actions", label: "Actions", render: renderSeriesActions },
  ]
  const hasActiveFilters = Boolean(search || difficultyLevel || setNumber || Object.values(hierarchy).some(Boolean))
  const pageTitle = libraryView ? "Test Library" : "Test Series"

  return (
    <>
      <PageHeader
        title={pageTitle}
        current={pageTitle}
        description={libraryView ? "Browse, preview, and manage the assessments available in your learning library." : "Configure practice tests, mock exams, and assessments."}
        action={can("testSeries.create") && <Link className="admin-button admin-button--primary" to={`${seriesPath}/new`}><span aria-hidden="true">+</span> Add test series</Link>}
      />
      {notice && <p className="admin-notice admin-notice--success" role="status">{notice}</p>}
      {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}
      {(options.countryError || options.gradeError || options.curriculumError || options.subjectError || options.topicError) && (
        <p className="admin-notice admin-notice--error" role="alert">
          {options.countryError || options.gradeError || options.curriculumError || options.subjectError || options.topicError}
        </p>
      )}

      {libraryView && (
        <section className="admin-test-library-hero">
          <div>
            <span>YOUR TEST CATALOG</span>
            <h2>Explore your test library</h2>
            <p>Find, preview, and manage assessments across your academic programs.</p>
          </div>
          <strong>{pagination.total} {pagination.total === 1 ? "test" : "tests"}</strong>
        </section>
      )}

      <section className={`admin-panel admin-country-panel admin-test-series-panel${libraryView ? " admin-test-library-panel" : ""}`}>
        <div className="admin-test-series-filter">
          <FilterBar label={libraryView ? "Filter test library" : "Search and filter test series"}>
            {!libraryView && <SearchBar value={query} onChange={(value) => { setError(""); setLoading(value.trim() !== search); setQuery(value) }} placeholder="Search title or code" label="Search test series" />}
            {hierarchyFields.map((field) => {
              const fieldOptions = options[field.options]
              const optionLoading = field.key === "country"
                ? options.countriesLoading
                : field.key === "grade"
                  ? options.gradesLoading
                  : field.key === "curriculum"
                    ? options.curriculumsLoading
                    : field.key === "subject"
                      ? options.subjectsLoading
                      : options.topicsLoading
              return (
                <label className="admin-filter-field" key={field.key}>
                  <span>{field.label}</span>
                  <select
                    value={hierarchy[field.key]}
                    onChange={(event) => updateHierarchy(field.key, event.target.value)}
                    disabled={(field.parent && !hierarchy[field.parent]) || optionLoading}
                  >
                    <option value="">{field.key === "country" ? "All countries" : `All ${field.label.toLowerCase()}s`}</option>
                    {(fieldOptions || []).map((item) => (
                      <option key={item._id} value={item._id}>{field.key === "topic" ? `${item.code} — ${item.name}` : item.name}</option>
                    ))}
                  </select>
                </label>
              )
            })}
            <label className="admin-filter-field">
              <span>Difficulty level</span>
              <select value={difficultyLevel} onChange={(event) => { setDifficultyLevel(event.target.value); setPage(1); setLoading(true) }}>
                <option value="">All levels</option>
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advance">Advance</option>
              </select>
            </label>
            <label className="admin-filter-field">
              <span>Set number</span>
              <input
                type="number"
                min="1"
                step="1"
                value={setNumber}
                onChange={(event) => { setSetNumber(event.target.value); setPage(1); setLoading(true) }}
                aria-label="Filter by set number"
              />
            </label>
          </FilterBar>
        </div>
        {libraryView && records.length > 0 ? (
          <>
            {loading && <p className="admin-test-library-updating" role="status">Updating test library...</p>}
            <div className="admin-test-library-grid">
              {records.map((item, index) => {
                const country = item.topic?.subject?.curriculum?.grade?.country
                const grade = item.topic?.subject?.curriculum?.grade
                const curriculum = item.topic?.subject?.curriculum
                const subject = item.topic?.subject
                const palette = libraryCardPalettes[index % libraryCardPalettes.length]
                return (
                  <article
                    className="admin-test-library-card"
                    key={item._id}
                    style={{ "--admin-library-start": palette.start, "--admin-library-end": palette.end }}
                  >
                    <div className="admin-test-library-cover">
                      <div className="admin-test-library-card-top">
                        <span>{testTypeNames[item.testType] || "Test"}</span>
                      <StatusBadge status={item.status} />
                      </div>
                      <span className="admin-library-watermark" aria-hidden="true">{item.title.slice(0, 1)}</span>
                      <h2>{item.title}</h2>
                      <small>{item.code}</small>
                    </div>
                    <div className="admin-test-library-content">
                      <div className="admin-test-library-country">
                        <span aria-hidden="true">⌖</span>{country?.name || "Country unavailable"}
                      </div>
                      <div className="admin-test-library-tags">
                        {[grade?.name, curriculum?.name, subject?.name, item.topic?.name].filter(Boolean).map((tag) => (
                          <span key={tag}>{tag}</span>
                        ))}
                      </div>
                      <div className="admin-test-library-facts">
                        {item.difficultyLevel && <span>{item.difficultyLevel} · Set {item.setNumber}</span>}
                        <span><span aria-hidden="true">◷</span> {item.durationMinutes} min</span>
                        <span><span aria-hidden="true">☷</span> {item.totalQuestions} questions</span>
                        <span><span aria-hidden="true">◇</span> {item.tokenCost ?? item.totalQuestions} tokens</span>
                      </div>
                      <p className={`admin-test-library-readiness${item.activeQuestionCount < item.totalQuestions ? " admin-test-library-readiness--incomplete" : ""}`}>
                        {item.difficultyLevel
                          ? `${item.difficultyLevel}: ${item.questionCount}/${item.totalQuestions} questions; ${item.activeQuestionCount} active`
                          : `${item.activeQuestionCount} of ${item.totalQuestions} questions active`}
                      </p>
                      {renderSeriesActions(item)}
                    </div>
                  </article>
                )
              })}
            </div>
          </>
        ) : (
          <DataTable
            columns={columns}
            rows={records}
            rowKey={(item) => item._id}
            loading={loading}
            emptyTitle={hasActiveFilters ? "No matching test series" : "No test series yet"}
            emptyDescription={hasActiveFilters ? (libraryView ? "Adjust the academic filters and try again." : "Adjust the search or hierarchy filters and try again.") : "Create a draft test series under a test topic, then add questions."}
            emptyAction={!hasActiveFilters && can("testSeries.create") && (
              <Link className="admin-button admin-button--primary" to={`${seriesPath}/new`}>Create your first test series</Link>
            )}
          />
        )}
        {!loading && <Pagination page={pagination.page} totalPages={pagination.totalPages} total={pagination.total} limit={pageSize} onPageChange={(nextPage) => { beginLoading(); setPage(nextPage) }} />}
      </section>
      <ConfirmDeleteModal
        title={recordToDelete?.title}
        message="Test series with linked questions cannot be deleted."
        busy={deleting}
        onCancel={() => !deleting && setRecordToDelete(null)}
        onConfirm={confirmDelete}
      />
      {seriesToAssign && (
        <AssignTestToStudentModal
          testSeries={seriesToAssign}
          onClose={() => setSeriesToAssign(null)}
          onAssigned={finishAssignment}
        />
      )}
    </>
  )
}

export default TestSeriesList
