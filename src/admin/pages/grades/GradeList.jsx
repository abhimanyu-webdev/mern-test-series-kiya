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
  createGrade,
  deleteGrade,
  getCountryOptions,
  getGrades,
  updateGrade,
} from "../../services/adminApi"
import GradeForm from "./GradeForm"

const pageSize = 10

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value))
}

function GradeList() {
  const { can } = useAdminPermissions()
  const [countries, setCountries] = useState([])
  const [countriesLoading, setCountriesLoading] = useState(true)
  const [countryError, setCountryError] = useState("")
  const [grades, setGrades] = useState([])
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 0 })
  const [query, setQuery] = useState("")
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [formMode, setFormMode] = useState("")
  const [selectedGrade, setSelectedGrade] = useState(null)
  const [gradeToDelete, setGradeToDelete] = useState(null)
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
    getGrades({ page, limit: pageSize, search, sortBy: "sortOrder", sortOrder: "asc" })
      .then(({ data }) => {
        if (!active) return
        setGrades(data.data.grades)
        setPagination(data.pagination)
      })
      .catch((requestError) => {
        if (!active) return
        setError(requestError.response?.data?.message || "Grades could not be loaded. Please try again.")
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
    setSelectedGrade(null)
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

  async function saveGrade(values) {
    if (formMode === "create") {
      await createGrade(values)
      setNotice("Grade added successfully.")
    } else {
      await updateGrade(selectedGrade._id, values)
      setNotice("Grade updated successfully.")
    }
    closeForm()
    setLoading(true)
    setRefreshKey((current) => current + 1)
  }

  async function confirmDelete() {
    if (!gradeToDelete) return
    setDeleting(true)
    setError("")
    try {
      await deleteGrade(gradeToDelete._id)
      setNotice(`${gradeToDelete.name} deleted successfully.`)
      setGradeToDelete(null)
      setLoading(true)
      setPage((current) => Math.min(current, Math.max(1, pagination.totalPages - 1)))
      setRefreshKey((current) => current + 1)
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Grade could not be deleted.")
      setGradeToDelete(null)
    } finally {
      setDeleting(false)
    }
  }

  const columns = [
    {
      key: "name",
      label: "Grade",
      render: (grade) => (
        <div className="admin-grade-name">
          <span className="admin-grade-mark">{grade.sortOrder}</span>
          <span><strong>{grade.name}</strong></span>
        </div>
      ),
    },
    {
      key: "country",
      label: "Country",
      render: (grade) => grade.country
        ? <span>{grade.country.name} <span className="admin-code">{grade.country.countryCode}</span></span>
        : <span className="admin-field-error">Country unavailable</span>,
    },
    { key: "sortOrder", label: "Display order", render: (grade) => grade.sortOrder },
    { key: "status", label: "Status", render: (grade) => <StatusBadge status={grade.status} /> },
    { key: "createdAt", label: "Created", render: (grade) => formatDate(grade.createdAt) },
    {
      key: "actions",
      label: "Actions",
      render: (grade) => (
        <div className="admin-row-actions">
          <button type="button" onClick={() => { setSelectedGrade(grade); setFormMode("view") }} aria-label={`View ${grade.name}`}>View</button>
          {can("grades.update") && <button type="button" onClick={() => { setSelectedGrade(grade); setFormMode("edit") }} aria-label={`Edit ${grade.name}`}>Edit</button>}
          {can("grades.delete") && <button type="button" className="admin-row-action--danger" onClick={() => setGradeToDelete(grade)} aria-label={`Delete ${grade.name}`}>Delete</button>}
        </div>
      ),
    },
  ]

  const noCountries = !countriesLoading && !countryError && countries.length === 0
  const canCreate = !countriesLoading && countries.length > 0
  return (
    <>
      <PageHeader
        title="Grades"
        current="Grades"
        description="Organize grades within a country to build the next level of your academic hierarchy."
        action={can("grades.create") && (
          <button
            className="admin-button admin-button--primary"
            type="button"
            onClick={() => setFormMode("create")}
            disabled={!canCreate}
            title={noCountries ? "Add a country before creating grades" : undefined}
          >
            <span aria-hidden="true">+</span> Add grade
          </button>
        )}
      />

      {countryError && <p className="admin-notice admin-notice--error" role="alert">{countryError}</p>}
      {notice && <p className="admin-notice admin-notice--success" role="status">{notice}</p>}
      {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}

      <section className="admin-panel admin-country-panel">
        <FilterBar label="Grade search">
          <SearchBar value={query} onChange={handleSearch} placeholder="Search grades" label="Search grades" />
        </FilterBar>

        {noCountries ? (
          <div className="admin-empty-state">
            <span className="admin-empty-icon" aria-hidden="true">◇</span>
            <h2>Add a country first</h2>
            <p>Every grade must belong to a real country. Create a country before adding grades.</p>
            {can("countries.view") && <Link className="admin-button admin-button--primary" to="/admin/countries">Go to countries</Link>}
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={grades}
              rowKey={(grade) => grade._id}
              loading={loading || countriesLoading}
              emptyTitle={search ? "No matching grades" : "No grades yet"}
              emptyDescription={search
                ? "Try another search."
                : "Add a grade and associate it with a country."}
              emptyAction={!search && can("grades.create") && countries.length > 0 && (
                <button className="admin-button admin-button--primary" type="button" onClick={() => setFormMode("create")}>
                  Add your first grade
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
        <GradeForm
          mode={formMode}
          grade={selectedGrade}
          countries={countries}
          onClose={closeForm}
          onSave={saveGrade}
        />
      )}
      <ConfirmDeleteModal
        title={gradeToDelete?.name}
        message="This grade cannot be deleted while curriculum or other dependent records reference it."
        busy={deleting}
        onCancel={() => !deleting && setGradeToDelete(null)}
        onConfirm={confirmDelete}
      />
    </>
  )
}

export default GradeList
