import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { catalogTypes } from "../catalogMetadata"
import WebsiteCatalogFilter from "../components/WebsiteCatalogFilter"
import PublicTestCard from "../components/PublicTestCard"
import usePublicCatalog from "../hooks/usePublicCatalog"

const pageSize = 12

function WebsiteCategoryIndexPage({ type }) {
  const metadata = catalogTypes[type]
  const [filters, setFilters] = useState({})
  const [appliedFilters, setAppliedFilters] = useState({})
  const [page, setPage] = useState(1)
  const parameters = useMemo(
    () => ({ ...appliedFilters, page, limit: pageSize }),
    [appliedFilters, page],
  )
  const { catalog, loading, error } = usePublicCatalog(parameters)

  function applyFilters(nextFilters) {
    setFilters(nextFilters)
    setAppliedFilters(nextFilters)
    setPage(1)
  }

  return (
    <div className="web-page">
      <section className="web-detail-hero">
        <div className="web-container web-detail-hero-content">
          <nav className="web-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link><span aria-hidden="true">/</span><span>{metadata.label}</span>
          </nav>
          <h1>{metadata.label} for focused practice</h1>
          <p>{metadata.description} Choose an option below to see its available test series.</p>
          <div className="web-detail-hero-actions">
            <a className="web-button" href="#available-test-series">Explore test series <span aria-hidden="true">→</span></a>
            <Link className="web-button web-button--outline" to="/test-series">Browse all tests</Link>
          </div>
        </div>
      </section>

      <div className="web-container web-category-index-results">
        {error && <p className="web-alert" role="alert">{error}</p>}
        <WebsiteCatalogFilter
          categories={catalog.categories}
          initialFilters={filters}
          onSubmit={applyFilters}
        />
        <section className="web-section web-results-section" id="available-test-series">
            <div className="web-section-heading">
              <div>
                <span className="web-eyebrow">YOUR NEXT PRACTICE</span>
                <h2>Available test series</h2>
                <p>{catalog.pagination.total} published tests to explore.</p>
              </div>
            </div>
            {loading ? (
              <div className="web-test-grid" aria-label="Loading test series">
                {[1, 2, 3].map((item) => <div className="web-test-skeleton" key={item} />)}
              </div>
            ) : catalog.testSeries.length ? (
              <>
                <div className="web-test-grid">
                  {catalog.testSeries.map((series, index) => (
                    <PublicTestCard key={series._id} series={series} index={index} />
                  ))}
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
                <h2>No matching tests</h2>
                <p>Try changing your search or clearing one of the selected filters.</p>
              </div>
            )}
        </section>
      </div>
    </div>
  )
}

export default WebsiteCategoryIndexPage
