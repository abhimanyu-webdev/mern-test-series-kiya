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
  createCurriculum,
  deleteCurriculum,
  getCountryOptions,
  getCurriculums,
  updateCurriculum,
} from "../../services/adminApi"
import CurriculumForm from "./CurriculumForm"

const pageSize = 10

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value))
}

function CurriculumList() {
  const { can } = useAdminPermissions()
  const [countries, setCountries] = useState([])
  const [countriesLoading, setCountriesLoading] = useState(true)
  const [countryError, setCountryError] = useState("")
  const [curriculums, setCurriculums] = useState([])
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 0 })
  const [query, setQuery] = useState("")
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [formMode, setFormMode] = useState("")
  const [selectedCurriculum, setSelectedCurriculum] = useState(null)
  const [curriculumToDelete, setCurriculumToDelete] = useState(null)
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
    getCurriculums({ page, limit: pageSize, search, sortBy: "sortOrder", sortOrder: "asc" })
      .then(({ data }) => {
        if (!active) return
        setCurriculums(data.data.curriculums)
        setPagination(data.pagination)
      })
      .catch((requestError) => {
        if (!active) return
        setError(requestError.response?.data?.message || "Curriculums could not be loaded. Please try again.")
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
    setSelectedCurriculum(null)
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

  async function saveCurriculum(values) {
    if (formMode === "create") {
      await createCurriculum(values)
      setNotice("Curriculum added successfully.")
    } else {
      await updateCurriculum(selectedCurriculum._id, values)
      setNotice("Curriculum updated successfully.")
    }
    closeForm()
    setLoading(true)
    setRefreshKey((current) => current + 1)
  }

  async function confirmDelete() {
    if (!curriculumToDelete) return
    setDeleting(true)
    setError("")
    try {
      await deleteCurriculum(curriculumToDelete._id)
      setNotice(`${curriculumToDelete.name} deleted successfully.`)
      setCurriculumToDelete(null)
      setLoading(true)
      setPage((current) => Math.min(current, Math.max(1, pagination.totalPages - 1)))
      setRefreshKey((current) => current + 1)
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Curriculum could not be deleted.")
      setCurriculumToDelete(null)
    } finally {
      setDeleting(false)
    }
  }

  const columns = [
    {
      key: "name",
      label: "Curriculum",
      render: (curriculum) => (
        <div className="admin-grade-name">
          <span className="admin-grade-mark">{curriculum.sortOrder}</span>
          <span><strong>{curriculum.name}</strong></span>
        </div>
      ),
    },
    {
      key: "grade",
      label: "Grade",
      render: (curriculum) => curriculum.grade
        ? curriculum.grade.name
        : <span className="admin-field-error">Grade unavailable</span>,
    },
    {
      key: "country",
      label: "Country",
      render: (curriculum) => curriculum.grade?.country
        ? <span>{curriculum.grade.country.name} <span className="admin-code">{curriculum.grade.country.countryCode}</span></span>
        : <span className="admin-field-error">Country unavailable</span>,
    },
    { key: "sortOrder", label: "Display order", render: (curriculum) => curriculum.sortOrder },
    { key: "status", label: "Status", render: (curriculum) => <StatusBadge status={curriculum.status} /> },
    { key: "createdAt", label: "Created", render: (curriculum) => formatDate(curriculum.createdAt) },
    {
      key: "actions",
      label: "Actions",
      render: (curriculum) => (
        <div className="admin-row-actions">
          <button type="button" className="admin-row-action--view" onClick={() => { setSelectedCurriculum(curriculum); setFormMode("view") }} aria-label={`View ${curriculum.name}`}>View</button>
          {can("curriculums.update") && <button type="button" className="admin-row-action--edit" onClick={() => { setSelectedCurriculum(curriculum); setFormMode("edit") }} aria-label={`Edit ${curriculum.name}`}>Edit</button>}
          {can("curriculums.delete") && <button type="button" className="admin-row-action--danger" onClick={() => setCurriculumToDelete(curriculum)} aria-label={`Delete ${curriculum.name}`}>Delete</button>}
        </div>
      ),
    },
  ]

  const noCountries = !countriesLoading && !countryError && countries.length === 0
  const canCreate = !countriesLoading && countries.length > 0
  return (
    <>
      <PageHeader
        title="Curriculums"
        current="Curriculums"
        description="Connect curricula to a grade within its country."
        action={can("curriculums.create") && (
          <button
            className="admin-button admin-button--primary"
            type="button"
            onClick={() => setFormMode("create")}
            disabled={!canCreate}
            title={noCountries ? "Add a country before creating curriculums" : undefined}
          >
            <span aria-hidden="true">+</span> Add curriculum
          </button>
        )}
      />

      {countryError && <p className="admin-notice admin-notice--error" role="alert">{countryError}</p>}
      {notice && <p className="admin-notice admin-notice--success" role="status">{notice}</p>}
      {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}

      <section className="admin-panel admin-country-panel">
        <FilterBar label="Curriculum search">
          <SearchBar value={query} onChange={handleSearch} placeholder="Search curriculums" label="Search curriculums" />
        </FilterBar>

        {noCountries ? (
          <div className="admin-empty-state">
            <span className="admin-empty-icon" aria-hidden="true">◇</span>
            <h2>Add a country first</h2>
            <p>Every curriculum must belong to a grade, and every grade belongs to a country.</p>
            {can("countries.view") && <Link className="admin-button admin-button--primary" to="/admin/countries">Go to countries</Link>}
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={curriculums}
              rowKey={(curriculum) => curriculum._id}
              loading={loading || countriesLoading}
              emptyTitle={search ? "No matching curriculums" : "No curriculums yet"}
              emptyDescription={search
                ? "Try another search."
                : "Add a curriculum and associate it with a country and grade."}
              emptyAction={!search && can("curriculums.create") && countries.length > 0 && (
                <button className="admin-button admin-button--primary" type="button" onClick={() => setFormMode("create")}>
                  Add your first curriculum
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
        <CurriculumForm
          mode={formMode}
          curriculum={selectedCurriculum}
          countries={countries}
          onClose={closeForm}
          onSave={saveCurriculum}
        />
      )}
      <ConfirmDeleteModal
        title={curriculumToDelete?.name}
        message="This curriculum cannot be deleted while subject or other dependent records reference it."
        busy={deleting}
        onCancel={() => !deleting && setCurriculumToDelete(null)}
        onConfirm={confirmDelete}
      />
    </>
  )
}

export default CurriculumList
