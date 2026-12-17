import { useEffect, useState } from "react"
import { Link, useLocation } from "react-router-dom"
import ConfirmDeleteModal from "../../components/ConfirmDeleteModal"
import DataTable from "../../components/DataTable"
import FilterBar from "../../components/FilterBar"
import PageHeader from "../../components/PageHeader"
import Pagination from "../../components/Pagination"
import SearchBar from "../../components/SearchBar"
import StatusBadge from "../../components/StatusBadge"
import useAdminPermissions from "../../hooks/useAdminPermissions"
import resolveAssetUrl from "../../../services/assetUrl"
import {
  deleteQuestion,
  deleteQuestions,
  duplicateQuestion,
  getQuestions,
  getTestSeries,
} from "../../services/adminApi"

const pageSize = 10
const questionTypeNames = {
  single_choice: "Single choice",
  multiple_choice: "Multiple choice",
  true_false: "True / False",
  fill_blanks: "Fill in the blanks",
  short_answer: "Short answer",
  long_answer: "Long answer",
}
const difficultyNames = { easy: "Easy", medium: "Medium", hard: "Hard" }

function QuestionList() {
  const { can } = useAdminPermissions()
  const location = useLocation()
  const [questions, setQuestions] = useState([])
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 0 })
  const [query, setQuery] = useState("")
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)
  const [selectedIds, setSelectedIds] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [questionToDelete, setQuestionToDelete] = useState(null)
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [testSeriesOptions, setTestSeriesOptions] = useState([])
  const [testSeriesId, setTestSeriesId] = useState("")

  useEffect(() => {
    getTestSeries({ page: 1, limit: 100, sortBy: "title", sortOrder: "asc" })
      .then(({ data }) => setTestSeriesOptions(data.data.testSeries || []))
      .catch(() => setTestSeriesOptions([]))
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(query.trim())
      setPage(1)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [query])

  useEffect(() => {
    let active = true
    getQuestions({ page, limit: pageSize, search, testSeries: testSeriesId || undefined, sortBy: "createdAt", sortOrder: "desc" })
      .then(({ data }) => {
        if (!active) return
        setQuestions(data.data.questions)
        setPagination(data.pagination)
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || "Questions could not be loaded.")
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [page, search, refreshKey, testSeriesId])

  function beginLoading() {
    setError("")
    setLoading(true)
    setSelectedIds([])
  }

  async function duplicateRecord(question) {
    beginLoading()
    try {
      await duplicateQuestion(question._id)
      setNotice("Question duplicated as inactive. Review it before activation.")
      setRefreshKey((current) => current + 1)
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Question could not be duplicated.")
      setLoading(false)
    }
  }

  async function confirmDelete() {
    if (!questionToDelete) return
    setDeleting(true)
    setError("")
    try {
      await deleteQuestion(questionToDelete._id)
      setNotice("Question deleted successfully.")
      setQuestionToDelete(null)
      setLoading(true)
      const remainingPages = Math.max(1, Math.ceil((pagination.total - 1) / pageSize))
      setPage((current) => Math.min(current, remainingPages))
      setRefreshKey((current) => current + 1)
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Question could not be deleted.")
      setQuestionToDelete(null)
    } finally {
      setDeleting(false)
    }
  }

  async function confirmBulkDelete() {
    if (!selectedIds.length) return
    setDeleting(true)
    setError("")
    try {
      const { data } = await deleteQuestions(selectedIds)
      const deletedCount = data.data.deletedCount
      setNotice(`${deletedCount} selected question${deletedCount === 1 ? "" : "s"} deleted successfully.`)
      setSelectedIds([])
      setBulkDeleteOpen(false)
      setLoading(true)
      const remainingPages = Math.max(1, Math.ceil((pagination.total - deletedCount) / pageSize))
      setPage((current) => Math.min(current, remainingPages))
      setRefreshKey((current) => current + 1)
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Selected questions could not be deleted.")
      setBulkDeleteOpen(false)
    } finally {
      setDeleting(false)
    }
  }

  const visibleIds = questions.map((question) => question._id)
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id))
  const columns = [
    ...(can("questions.delete") ? [{
      key: "select",
      label: can("questions.delete") && (
        <input
          type="checkbox"
          aria-label="Select all questions on this page"
          checked={allVisibleSelected}
          onChange={() => setSelectedIds(allVisibleSelected ? [] : visibleIds)}
        />
      ),
      render: (question) => can("questions.delete") && (
        <input
          type="checkbox"
          aria-label={`Select question ${question._id.slice(-8)}`}
          checked={selectedIds.includes(question._id)}
          onChange={() => setSelectedIds((current) => current.includes(question._id)
            ? current.filter((id) => id !== question._id)
            : [...current, question._id])}
        />
      ),
    }] : []),
    {
      key: "questionText",
      label: "Question",
      render: (question) => (
        <div className="admin-question-row">
          <strong>{question.questionText || (question.questionImage ? "Image-based question" : "Question text unavailable")}</strong>
          {question.questionImage && (
            <img className="admin-question-list-image" src={resolveAssetUrl(question.questionImage)} alt="Question visual" onError={(event) => { event.currentTarget.hidden = true }} />
          )}
          {Array.isArray(question.options) && question.options.some((option) => typeof option !== "string" && option.image) && (
            <div className="admin-question-list-option-images">
              {question.options.map((option, index) => (
                typeof option !== "string" && option.image
                  ? <img key={index} src={resolveAssetUrl(option.image)} alt={`Option ${String.fromCharCode(65 + index)} visual`} onError={(event) => { event.currentTarget.hidden = true }} />
                  : null
              ))}
            </div>
          )}
        </div>
      ),
    },
    { key: "questionType", label: "Type", render: (question) => questionTypeNames[question.questionType] },
    { key: "testSeries", label: "Test series", render: (question) => question.testSeries?.title || "Test series unavailable" },
    { key: "difficulty", label: "Difficulty", render: (question) => difficultyNames[question.difficulty] },
    { key: "status", label: "Status", render: (question) => <StatusBadge status={question.status} /> },
    {
      key: "actions",
      label: "Actions",
      render: (question) => (
        <div className="admin-row-actions">
          <Link to={`/admin/questions/${question._id}/view`}>View</Link>
          {can("questions.update") && <Link to={`/admin/questions/${question._id}/edit`}>Edit</Link>}
          {can("questions.create") && <button type="button" onClick={() => duplicateRecord(question)} aria-label={`Duplicate question ${question._id.slice(-8)}`}>Duplicate</button>}
          {can("questions.delete") && <button type="button" className="admin-row-action--danger" onClick={() => setQuestionToDelete(question)} aria-label={`Delete question ${question._id.slice(-8)}`}>Delete</button>}
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Question Bank"
        current="Question Bank"
        description="Create, preview, filter, and maintain questions for your tests."
        action={can("questions.create") && <Link className="admin-button admin-button--primary" to="/admin/questions/new"><span aria-hidden="true">+</span> Add question</Link>}
      />
      {(notice || location.state?.notice) && <p className="admin-notice admin-notice--success" role="status">{notice || location.state.notice}</p>}
      {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}

      <section className="admin-panel admin-country-panel">
        <FilterBar label="Question search" className="admin-question-filter">
          <SearchBar value={query} onChange={(value) => { setError(""); setLoading(value.trim() !== search); setSelectedIds([]); setQuery(value) }} placeholder="Search question text" label="Search questions" />
          <label className="admin-filter-select">
            <span>Test series</span>
            <select
              value={testSeriesId}
              onChange={(event) => {
                setTestSeriesId(event.target.value)
                setPage(1)
                setLoading(true)
                setSelectedIds([])
              }}
            >
              <option value="">All test series</option>
              {testSeriesOptions.map((series) => (
                <option key={series._id} value={series._id}>{series.title}</option>
              ))}
            </select>
          </label>
        </FilterBar>

        {can("questions.delete") && <div className="admin-question-bulk-actions">
          <span>{selectedIds.length} selected</span>
          <button
            className="admin-button admin-button--subtle"
            type="button"
            disabled={!visibleIds.length}
            onClick={() => setSelectedIds(allVisibleSelected ? [] : visibleIds)}
          >
            {allVisibleSelected ? "Clear page selection" : "Select page"}
          </button>
          <button
            className="admin-button admin-button--danger"
            type="button"
            disabled={!selectedIds.length}
            onClick={() => setBulkDeleteOpen(true)}
          >
            Delete selected
          </button>
        </div>}

        <DataTable
          columns={columns}
          rows={questions}
          rowKey={(question) => question._id}
          loading={loading}
          emptyTitle={search ? "No matching questions" : "No questions yet"}
          emptyDescription={search ? "Try another search." : "Create a test topic and test series before adding questions."}
          emptyAction={!search && can("questions.create") && (
            <Link className="admin-button admin-button--primary" to="/admin/questions/new">Add your first question</Link>
          )}
        />
        {!loading && <Pagination page={pagination.page} totalPages={pagination.totalPages} total={pagination.total} limit={pageSize} onPageChange={(nextPage) => { beginLoading(); setPage(nextPage) }} />}
      </section>

      <ConfirmDeleteModal
        title={questionToDelete ? `question ${questionToDelete._id.slice(-8)}` : ""}
        message="This action cannot be undone. Related evaluation records, if any, must be handled first."
        busy={deleting}
        onCancel={() => !deleting && setQuestionToDelete(null)}
        onConfirm={confirmDelete}
      />
      <ConfirmDeleteModal
        title={bulkDeleteOpen ? `${selectedIds.length} questions` : ""}
        message="This permanently removes the selected questions. The bulk request is limited to the currently selected records."
        busy={deleting}
        onCancel={() => !deleting && setBulkDeleteOpen(false)}
        onConfirm={confirmBulkDelete}
      />
    </>
  )
}

export default QuestionList
