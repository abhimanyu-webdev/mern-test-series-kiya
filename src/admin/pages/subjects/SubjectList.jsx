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
import {
  createSubject,
  deleteSubject,
  getCountryOptions,
  getSubjects,
  updateSubject,
} from "../../services/adminApi"
import SubjectForm from "./SubjectForm"

const pageSize = 10

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value))
}

function SubjectList() {
  const { can } = useAdminPermissions()
  const [countries, setCountries] = useState([])
  const [countriesLoading, setCountriesLoading] = useState(true)
  const [countryError, setCountryError] = useState("")
  const [subjects, setSubjects] = useState([])
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 0 })
  const [query, setQuery] = useState("")
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [formMode, setFormMode] = useState("")
  const [selectedSubject, setSelectedSubject] = useState(null)
  const [subjectToDelete, setSubjectToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let active = true
    getCountryOptions()
      .then(({ data }) => {
        if (active) setCountries(data.data.countries)
      })
      .catch((requestError) => {
        if (active) setCountryError(requestError.response?.data?.message || "Country options could not be loaded.")
      })
      .finally(() => {
        if (active) setCountriesLoading(false)
      })

    return () => {
      active = false
    }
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
    getSubjects({ page, limit: pageSize, search, sortBy: "sortOrder", sortOrder: "asc" })
      .then(({ data }) => {
        if (!active) return
        setSubjects(data.data.subjects)
        setPagination(data.pagination)
      })
      .catch((requestError) => {
        if (!active) return
        setError(requestError.response?.data?.message || "Subjects could not be loaded. Please try again.")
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
    setSelectedSubject(null)
  }

  function beginLoading() {
    setError("")
    setLoading(true)
  }

  function handleSearch(value) {
    setError("")
    setLoading(value.trim() !== search)
    setQuery(value)
  }

  async function saveSubject(values) {
    if (formMode === "create") {
      await createSubject(values)
      setNotice("Subject added successfully.")
    } else {
      await updateSubject(selectedSubject._id, values)
      setNotice("Subject updated successfully.")
    }
    closeForm()
    setLoading(true)
    setRefreshKey((current) => current + 1)
  }

  async function confirmDelete() {
    if (!subjectToDelete) return
    setDeleting(true)
    setError("")
    try {
      await deleteSubject(subjectToDelete._id)
      setNotice(`${subjectToDelete.name} deleted successfully.`)
      setSubjectToDelete(null)
      setLoading(true)
      setPage((current) => Math.min(current, Math.max(1, pagination.totalPages - 1)))
      setRefreshKey((current) => current + 1)
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Subject could not be deleted.")
      setSubjectToDelete(null)
    } finally {
      setDeleting(false)
    }
  }

  const columns = [
    {
      key: "name",
      label: "Subject",
      render: (subject) => (
        <div className="admin-grade-name">
          <span className="admin-grade-mark">{subject.sortOrder}</span>
          <span><strong>{subject.name}</strong></span>
        </div>
      ),
    },
    {
      key: "curriculum",
      label: "Curriculum",
      render: (subject) => subject.curriculum
        ? subject.curriculum.name
        : <span className="admin-field-error">Curriculum unavailable</span>,
    },
    {
      key: "grade",
      label: "Grade",
      render: (subject) => subject.curriculum?.grade
        ? subject.curriculum.grade.name
        : <span className="admin-field-error">Grade unavailable</span>,
    },
    {
      key: "country",
      label: "Country",
      render: (subject) => subject.curriculum?.grade?.country
        ? <span>{subject.curriculum.grade.country.name} <span className="admin-code">{subject.curriculum.grade.country.countryCode}</span></span>
        : <span className="admin-field-error">Country unavailable</span>,
    },
    { key: "sortOrder", label: "Display order", render: (subject) => subject.sortOrder },
    { key: "status", label: "Status", render: (subject) => <StatusBadge status={subject.status} /> },
    { key: "createdAt", label: "Created", render: (subject) => formatDate(subject.createdAt) },
    {
      key: "actions",
      label: "Actions",
      render: (subject) => (
        <div className="admin-row-actions">
          <button type="button" onClick={() => { setSelectedSubject(subject); setFormMode("view") }} aria-label={`View ${subject.name}`}>View</button>
          {can("subjects.update") && <button type="button" onClick={() => { setSelectedSubject(subject); setFormMode("edit") }} aria-label={`Edit ${subject.name}`}>Edit</button>}
          {can("subjects.delete") && <button type="button" className="admin-row-action--danger" onClick={() => setSubjectToDelete(subject)} aria-label={`Delete ${subject.name}`}>Delete</button>}
        </div>
      ),
    },
  ]

  const noCountries = !countriesLoading && !countryError && countries.length === 0
  const canCreate = !countriesLoading && countries.length > 0
  return (
    <>
      <PageHeader
        title="Subjects"
        current="Subjects"
        description="Organize subjects within a curriculum, grade, and country."
        action={can("subjects.create") && (
          <button
            className="admin-button admin-button--primary"
            type="button"
            onClick={() => setFormMode("create")}
            disabled={!canCreate}
            title={noCountries ? "Add a country before creating subjects" : undefined}
          >
            <span aria-hidden="true">+</span> Add subject
          </button>
        )}
      />

      {countryError && <p className="admin-notice admin-notice--error" role="alert">{countryError}</p>}
      {notice && <p className="admin-notice admin-notice--success" role="status">{notice}</p>}
      {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}

      <section className="admin-panel admin-country-panel">
        <FilterBar label="Subject search">
          <SearchBar value={query} onChange={handleSearch} placeholder="Search subjects" label="Search subjects" />
        </FilterBar>

        {noCountries ? (
          <div className="admin-empty-state">
            <span className="admin-empty-icon" aria-hidden="true">◇</span>
            <h2>Add a country first</h2>
            <p>Every subject belongs to a curriculum, grade, and country. Start by adding a country.</p>
            {can("countries.view") && <Link className="admin-button admin-button--primary" to="/admin/countries">Go to countries</Link>}
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={subjects}
              rowKey={(subject) => subject._id}
              loading={loading || countriesLoading}
              emptyTitle={search ? "No matching subjects" : "No subjects yet"}
              emptyDescription={search
                ? "Try another search."
                : "Add a subject and associate it with a curriculum."}
              emptyAction={!search && can("subjects.create") && countries.length > 0 && (
                <button className="admin-button admin-button--primary" type="button" onClick={() => setFormMode("create")}>
                  Add your first subject
                </button>
              )}
            />
            {!loading && (
              <Pagination
                page={pagination.page}
                totalPages={pagination.totalPages}
                total={pagination.total}
                limit={pageSize}
                onPageChange={(nextPage) => { beginLoading(); setPage(nextPage) }}
              />
            )}
          </>
        )}
      </section>

      {formMode && (
        <SubjectForm
          mode={formMode}
          subject={selectedSubject}
          countries={countries}
          onClose={closeForm}
          onSave={saveSubject}
        />
      )}
      <ConfirmDeleteModal
        title={subjectToDelete?.name}
        message="This subject cannot be deleted while test topics or other dependent records reference it."
        busy={deleting}
        onCancel={() => !deleting && setSubjectToDelete(null)}
        onConfirm={confirmDelete}
      />
    </>
  )
}

export default SubjectList
