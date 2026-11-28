import { useMemo, useState } from "react"
import { Link, useParams } from "react-router-dom"
import useSiteSettings from "../../services/useSiteSettings"
import { catalogTypes } from "../catalogMetadata"
import WebsiteCatalogFilter from "../components/WebsiteCatalogFilter"
import PublicTestCard from "../components/PublicTestCard"
import usePublicCatalog from "../hooks/usePublicCatalog"

function WebsiteCategoryPage({ type }) {
  const { id } = useParams()
  const metadata = catalogTypes[type]
  const { settings } = useSiteSettings()
  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState({ [metadata.idField]: id })

  const parameters = useMemo(() => ({
    ...filters,
    [metadata.idField]: id,
    page,
    limit: 9,
  }), [filters, id, metadata.idField, page])
  const { catalog, loading, error } = usePublicCatalog(parameters)
  const category = catalog.categories[type].find((item) => item.id === id)
  const hasRefinements = Object.entries(filters).some(([key, value]) => key !== metadata.idField && Boolean(value))

  function applyFilters(nextFilters) {
    setFilters({ ...nextFilters, [metadata.idField]: id })
    setPage(1)
  }

  return (
    <div className="web-page">
      <section className="web-detail-hero">
        <div className="web-container web-detail-hero-content">
          <nav className="web-breadcrumb web-breadcrumb--light" aria-label="Breadcrumb">
            <Link to="/">Home</Link><span aria-hidden="true">/</span>
            <Link to={`/${type}`}>{metadata.label}</Link><span aria-hidden="true">/</span>
            <span>{category?.name || metadata.singular}</span>
          </nav>
          <span className="web-eyebrow">{metadata.singular.toUpperCase()} TEST SERIES</span>
          <h1>{category?.name || "Explore available tests"}</h1>
          <p>{metadata.intro}</p>
          <div className="web-detail-hero-actions">
            <a className="web-button" href="#available-test-series">Explore test series <span aria-hidden="true">→</span></a>
            {settings?.contact?.contactEmail && (
              <a className="web-button web-button--outline" href={`mailto:${settings.contact.contactEmail}`}>Contact us</a>
            )}
          </div>
        </div>
      </section>

      <div className="web-container web-detail-content">
        <WebsiteCatalogFilter
          categories={catalog.categories}
          initialFilters={filters}
          lockedField={metadata.idField}
          onSubmit={applyFilters}
        />

        <section className="web-section web-results-section" id="available-test-series">
          <div className="web-section-heading">
            <div>
              <span className="web-eyebrow">YOUR NEXT PRACTICE</span>
              <h2>Available test series</h2>
              <p>{category ? `Choose a test to begin practicing in ${category.name}.` : "Published tests currently available to explore."}</p>
            </div>
            <Link className="web-text-link" to="/test-series">All test series <span aria-hidden="true">→</span></Link>
          </div>

          {error && <p className="web-alert" role="alert">{error}</p>}
          {loading ? (
            <div className="web-test-grid" aria-label="Loading test series">
              {[1, 2, 3].map((item) => <div className="web-test-skeleton" key={item} />)}
            </div>
          ) : !category ? (
            <div className="web-empty-state">
              <h2>This page is not available</h2>
              <p>It may have no currently published tests, or the link may be out of date.</p>
              <Link className="web-button" to={`/${type}`}>Browse {metadata.label.toLowerCase()}</Link>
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
              <span aria-hidden="true">✦</span>
              <h2>{hasRefinements ? "No matching tests" : "No published tests here yet"}</h2>
              <p>
                {hasRefinements
                  ? "Try clearing one or more filters to see available test series."
                  : `Published test series for ${category.name} will appear here when they are available.`}
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

export default WebsiteCategoryPage
