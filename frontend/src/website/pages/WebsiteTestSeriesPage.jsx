import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import WebsiteCatalogFilter from "../components/WebsiteCatalogFilter"
import PublicTestCard from "../components/PublicTestCard"
import usePublicCatalog from "../hooks/usePublicCatalog"

function WebsiteTestSeriesPage() {
  const [filters, setFilters] = useState({})
  const [appliedFilters, setAppliedFilters] = useState({})
  const [page, setPage] = useState(1)
  const parameters = useMemo(() => ({ ...appliedFilters, page, limit: 12 }), [appliedFilters, page])
  const { catalog, loading, error } = usePublicCatalog(parameters)

  function applyFilters(nextFilters) {
    setFilters(nextFilters)
    setAppliedFilters(nextFilters)
    setPage(1)
  }
  const hasFilters = Object.values(appliedFilters).some(Boolean)

  return (
    <div className="web-page">
      <section className="web-simple-hero">
        <div className="web-container">
          <nav className="web-breadcrumb web-breadcrumb--light" aria-label="Breadcrumb">
            <Link to="/">Home</Link><span aria-hidden="true">/</span><span>Test series</span>
          </nav>
          <span className="web-eyebrow">YOUR NEXT PRACTICE</span>
          <h1>Explore test series</h1>
          <p>Find published tests by title, country, grade, curriculum, subject, or topic.</p>
        </div>
      </section>
      <div className="web-container web-detail-content">
        <WebsiteCatalogFilter categories={catalog.categories} initialFilters={filters} onSubmit={applyFilters} />
        <section className="web-section web-results-section">
          <div className="web-section-heading">
            <div><h2>Available test series</h2><p>{catalog.pagination.total} published tests to explore.</p></div>
          </div>
          {error && <p className="web-alert" role="alert">{error}</p>}
          {loading ? (
            <div className="web-test-grid" aria-label="Loading test series">
              {[1, 2, 3].map((item) => <div className="web-test-skeleton" key={item} />)}
            </div>
          ) : catalog.testSeries.length ? (
            <>
              <div className="web-test-grid">
                {catalog.testSeries.map((series, index) => <PublicTestCard key={series._id} series={series} index={index} />)}
              </div>
              {catalog.pagination.totalPages > 1 && (
                <div className="web-pagination">
                  <span>{catalog.pagination.total} test series</span>
                  <div>
                    <button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page === 1}>Previous</button>
                    <span>Page {page} of {catalog.pagination.totalPages}</span>
                    <button type="button" onClick={() => setPage((current) => Math.min(catalog.pagination.totalPages, current + 1))} disabled={page >= catalog.pagination.totalPages}>Next</button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="web-empty-state">
              <h2>{hasFilters ? "No matching tests" : "No published tests yet"}</h2>
              <p>{hasFilters ? "Try changing your search or clearing one of the selected filters." : "Published test series will appear here when they are available."}</p>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

export default WebsiteTestSeriesPage
