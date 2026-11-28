import { useEffect, useState } from "react"
import ConfirmDeleteModal from "../../components/ConfirmDeleteModal"
import DataTable from "../../components/DataTable"
import FilterBar from "../../components/FilterBar"
import PageHeader from "../../components/PageHeader"
import Pagination from "../../components/Pagination"
import SearchBar from "../../components/SearchBar"
import StatusBadge from "../../components/StatusBadge"
import useAdminPermissions from "../../hooks/useAdminPermissions"
import { createCountry, deleteCountry, getCountries, updateCountry } from "../../services/adminApi"
import CountryForm from "./CountryForm"

const pageSize = 10

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value))
}

function CountryList() {
  const { can } = useAdminPermissions()
  const [countries, setCountries] = useState([])
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 0 })
  const [query, setQuery] = useState("")
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [formMode, setFormMode] = useState("")
  const [selectedCountry, setSelectedCountry] = useState(null)
  const [countryToDelete, setCountryToDelete] = useState(null)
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
    getCountries({ page, limit: pageSize, search, sortBy: "name", sortOrder: "asc" })
      .then(({ data }) => {
        if (!active) return
        setCountries(data.data.countries)
        setPagination(data.pagination)
      })
      .catch((requestError) => {
        if (!active) return
        setError(requestError.response?.data?.message || "Countries could not be loaded. Please try again.")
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
    setSelectedCountry(null)
  }

  function handleSearch(value) {
    setError("")
    setLoading(value.trim() !== search)
    setQuery(value)
  }

  function handlePageChange(nextPage) {
    setError("")
    setLoading(true)
    setPage(nextPage)
  }

  async function saveCountry(values) {
    if (formMode === "create") {
      await createCountry(values)
      setNotice("Country added successfully.")
    } else {
      await updateCountry(selectedCountry._id, values)
      setNotice("Country updated successfully.")
    }
    closeForm()
    setLoading(true)
    setRefreshKey((current) => current + 1)
  }

  async function confirmDelete() {
    if (!countryToDelete) return
    setDeleting(true)
    setError("")
    try {
      await deleteCountry(countryToDelete._id)
      setNotice(`${countryToDelete.name} deleted successfully.`)
      setCountryToDelete(null)
      setLoading(true)
      setPage((current) => Math.min(current, Math.max(1, pagination.totalPages - 1)))
      setRefreshKey((current) => current + 1)
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Country could not be deleted.")
      setCountryToDelete(null)
    } finally {
      setDeleting(false)
    }
  }

  const columns = [
    {
      key: "country",
      label: "Country",
      render: (country) => (
        <div className="admin-country-name">
          <span className="admin-country-mark">{country.countryCode}</span>
          <span><strong>{country.name}</strong></span>
        </div>
      ),
    },
    {
      key: "countryCode",
      label: "Country code",
      render: (country) => <span className="admin-code">{country.countryCode}</span>,
    },
    { key: "status", label: "Status", render: (country) => <StatusBadge status={country.status} /> },
    { key: "createdAt", label: "Created", render: (country) => formatDate(country.createdAt) },
    {
      key: "actions",
      label: "Actions",
      render: (country) => (
        <div className="admin-row-actions">
          <button type="button" onClick={() => { setSelectedCountry(country); setFormMode("view") }} aria-label={`View ${country.name}`}>View</button>
          {can("countries.update") && <button type="button" onClick={() => { setSelectedCountry(country); setFormMode("edit") }} aria-label={`Edit ${country.name}`}>Edit</button>}
          {can("countries.delete") && <button type="button" className="admin-row-action--danger" onClick={() => setCountryToDelete(country)} aria-label={`Delete ${country.name}`}>Delete</button>}
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Countries"
        current="Countries"
        description="Manage the country records that start your academic hierarchy."
        action={can("countries.create") && (
          <button className="admin-button admin-button--primary" type="button" onClick={() => setFormMode("create")}>
            <span aria-hidden="true">+</span> Add country
          </button>
        )}
      />

      {notice && <p className="admin-notice admin-notice--success" role="status">{notice}</p>}
      {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}

      <section className="admin-panel admin-country-panel">
        <FilterBar label="Country search">
          <SearchBar value={query} onChange={handleSearch} placeholder="Search countries or codes" label="Search countries" />
        </FilterBar>

        <DataTable
          columns={columns}
          rows={countries}
          rowKey={(country) => country._id}
          loading={loading}
          emptyTitle={search ? "No matching countries" : "No countries yet"}
          emptyDescription={search
            ? "Try another search."
            : "Add a country to begin building your academic hierarchy."}
          emptyAction={!search && can("countries.create") && (
            <button className="admin-button admin-button--primary" type="button" onClick={() => setFormMode("create")}>
              Add your first country
            </button>
          )}
        />
        {!loading && (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            limit={pageSize}
            onPageChange={handlePageChange}
          />
        )}
      </section>

      {formMode && (
        <CountryForm
          mode={formMode}
          country={selectedCountry}
          onClose={closeForm}
          onSave={saveCountry}
        />
      )}
      <ConfirmDeleteModal
        title={countryToDelete?.name}
        message="This action cannot be undone. Countries with linked academic records cannot be deleted."
        busy={deleting}
        onCancel={() => !deleting && setCountryToDelete(null)}
        onConfirm={confirmDelete}
      />
    </>
  )
}

export default CountryList
