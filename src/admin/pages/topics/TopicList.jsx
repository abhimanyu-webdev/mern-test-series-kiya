import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import ConfirmDeleteModal from "../../components/ConfirmDeleteModal"
import DataTable from "../../components/DataTable"
import FilterBar from "../../components/FilterBar"
import PageHeader from "../../components/PageHeader"
import Pagination from "../../components/Pagination"
import SearchBar from "../../components/SearchBar"
import StatusBadge from "../../components/StatusBadge"
import useAdminPermissions from "../../hooks/useAdminPermissions"
import useAdminHierarchyOptions from "../../hooks/useAdminHierarchyOptions"
import { createTopic, deleteTopic, getTopics, updateTopic } from "../../services/adminApi"
import TopicForm from "./TopicForm"

const pageSize = 10
const difficultyNames = { easy: "Easy", medium: "Medium", hard: "Hard" }

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value))
}

function TopicList() {
  const { can } = useAdminPermissions()
  const options = useAdminHierarchyOptions({})
  const [topics, setTopics] = useState([])
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 0 })
  const [query, setQuery] = useState("")
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [formMode, setFormMode] = useState("")
  const [selectedTopic, setSelectedTopic] = useState(null)
  const [topicToDelete, setTopicToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(query.trim())
      setPage(1)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [query])

  useEffect(() => {
    let active = true
    getTopics({ page, limit: pageSize, search, sortBy: "sortOrder", sortOrder: "asc" })
      .then(({ data }) => {
        if (!active) return
        setTopics(data.data.topics)
        setPagination(data.pagination)
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || "Test topics could not be loaded.")
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [page, search, refreshKey])

  function closeForm() {
    setFormMode("")
    setSelectedTopic(null)
  }

  function beginLoading() {
    setError("")
    setLoading(true)
  }

  async function saveTopic(values) {
    if (formMode === "create") {
      await createTopic(values)
      setNotice("Test topic added successfully.")
    } else {
      await updateTopic(selectedTopic._id, values)
      setNotice("Test topic updated successfully.")
    }
    closeForm()
    setLoading(true)
    setRefreshKey((current) => current + 1)
  }

  async function confirmDelete() {
    if (!topicToDelete) return
    setDeleting(true)
    setError("")
    try {
      await deleteTopic(topicToDelete._id)
      setNotice(`${topicToDelete.name} deleted successfully.`)
      setTopicToDelete(null)
      setLoading(true)
      setPage((current) => Math.min(current, Math.max(1, pagination.totalPages - 1)))
      setRefreshKey((current) => current + 1)
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Test topic could not be deleted.")
      setTopicToDelete(null)
    } finally {
      setDeleting(false)
    }
  }

  const columns = [
    {
      key: "name",
      label: "Test topic",
      render: (item) => (
        <div className="admin-grade-name">
          <span className="admin-grade-mark">{item.sortOrder}</span>
          <span><strong>{item.name}</strong><small>{item.code}</small></span>
        </div>
      ),
    },
    { key: "subject", label: "Subject", render: (item) => item.subject?.name || "Subject unavailable" },
    { key: "curriculum", label: "Curriculum", render: (item) => item.subject?.curriculum?.name || "—" },
    { key: "grade", label: "Grade", render: (item) => item.subject?.curriculum?.grade?.name || "—" },
    {
      key: "parentTopic",
      label: "Parent topic",
      render: (item) => item.parentTopic ? `${item.parentTopic.code} · ${item.parentTopic.name}` : "—",
    },
    { key: "difficulty", label: "Difficulty", render: (item) => difficultyNames[item.difficulty] },
    { key: "status", label: "Status", render: (item) => <StatusBadge status={item.status} /> },
    { key: "createdAt", label: "Created", render: (item) => formatDate(item.createdAt) },
    {
      key: "actions",
      label: "Actions",
      render: (item) => (
        <div className="admin-row-actions">
          <button type="button" onClick={() => { setSelectedTopic(item); setFormMode("view") }} aria-label={`View ${item.name}`}>View</button>
          {can("topics.update") && <button type="button" onClick={() => { setSelectedTopic(item); setFormMode("edit") }} aria-label={`Edit ${item.name}`}>Edit</button>}
          {can("topics.delete") && <button type="button" className="admin-row-action--danger" onClick={() => setTopicToDelete(item)} aria-label={`Delete ${item.name}`}>Delete</button>}
        </div>
      ),
    },
  ]

  const noCountries = !options.countriesLoading && !options.countryError && options.countries.length === 0
  return (
    <>
      <PageHeader
        title="Test Topics"
        current="Test Topics"
        description="Break subjects into searchable topics and optional subtopics."
        action={can("topics.create") && (
          <button className="admin-button admin-button--primary" type="button" onClick={() => setFormMode("create")} disabled={options.countriesLoading || !options.countries.length}>
            <span aria-hidden="true">+</span> Add topic
          </button>
        )}
      />
      {options.countryError && <p className="admin-notice admin-notice--error" role="alert">{options.countryError}</p>}
      {notice && <p className="admin-notice admin-notice--success" role="status">{notice}</p>}
      {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}

      <section className="admin-panel admin-country-panel">
        <FilterBar label="Test topic search">
          <SearchBar value={query} onChange={(value) => { setError(""); setLoading(value.trim() !== search); setQuery(value) }} placeholder="Search topics or codes" label="Search test topics" />
        </FilterBar>

        {noCountries ? (
          <div className="admin-empty-state">
            <span className="admin-empty-icon" aria-hidden="true">◇</span>
            <h2>Add a country first</h2>
            <p>Topics are connected through a subject, curriculum, grade, and country.</p>
            {can("countries.view") && <Link className="admin-button admin-button--primary" to="/admin/countries">Go to countries</Link>}
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={topics}
              rowKey={(item) => item._id}
              loading={loading}
              emptyTitle={search ? "No matching test topics" : "No test topics yet"}
              emptyDescription={search ? "Try another search." : "Add a topic under a real subject to continue the hierarchy."}
              emptyAction={!search && can("topics.create") && options.countries.length > 0 && (
                <button className="admin-button admin-button--primary" type="button" onClick={() => setFormMode("create")}>Add your first topic</button>
              )}
            />
            {!loading && <Pagination page={pagination.page} totalPages={pagination.totalPages} total={pagination.total} limit={pageSize} onPageChange={(nextPage) => { beginLoading(); setPage(nextPage) }} />}
          </>
        )}
      </section>

      {formMode && <TopicForm mode={formMode} topic={selectedTopic} countries={options.countries} onClose={closeForm} onSave={saveTopic} />}
      <ConfirmDeleteModal
        title={topicToDelete?.name}
        message="Topics with subtopics or test series cannot be deleted."
        busy={deleting}
        onCancel={() => !deleting && setTopicToDelete(null)}
        onConfirm={confirmDelete}
      />
    </>
  )
}

export default TopicList
