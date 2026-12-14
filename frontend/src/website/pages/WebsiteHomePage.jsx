import { useMemo, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import useSiteSettings from "../../services/useSiteSettings"
import { categoryPath } from "../catalogMetadata"
import PublicTestCard from "../components/PublicTestCard"
import WebsiteCatalogFilter from "../components/WebsiteCatalogFilter"
import usePublicCatalog from "../hooks/usePublicCatalog"

function WebsiteHomePage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { settings } = useSiteSettings()
  const initialSearch = searchParams.get("search") || ""
  const [appliedFilters, setAppliedFilters] = useState({ search: initialSearch })
  const [page, setPage] = useState(1)
  const activeFilters = useMemo(() => (
    (appliedFilters.search || "") === initialSearch
      ? appliedFilters
      : initialSearch ? { search: initialSearch } : {}
  ), [appliedFilters, initialSearch])
  const activePage = activeFilters === appliedFilters ? page : 1
  const parameters = useMemo(() => ({
    ...activeFilters,
    page: activePage,
    limit: 8,
  }), [activeFilters, activePage])
  const { catalog, loading, error } = usePublicCatalog(parameters)
  const subjects = catalog.categories.subjects.slice(0, 4)
  const countries = catalog.categories.countries.slice(0, 4)
  const grades = catalog.categories.grades.slice(0, 3)
  const websiteName = settings?.general?.websiteName || "Kiya Learning"

  function applyFilters(nextFilters) {
    setAppliedFilters(nextFilters)
    setPage(1)
    const search = nextFilters.search?.trim()
    setSearchParams(search ? { search } : {}, { replace: true })
  }

  return (
    <div className="web-home">
      <section className="web-home-hero">
        <div className="web-container web-home-hero-inner">
          <div className="web-home-hero-copy">
            <span className="web-hero-badge"><span aria-hidden="true">●</span> Online exam practice, made focused</span>
            <h1>Test series &amp; exam practice <span>for every next step.</span></h1>
            <p>Explore published test series, practice at your pace, and keep your learning journey moving forward.</p>
            <div className="web-home-hero-actions">
              <a className="web-button" href="#test-series">Explore test series <span aria-hidden="true">→</span></a>
              <Link className="web-button web-button--outline" to="/register">Start practicing</Link>
            </div>
            <div className="web-hero-note"><span aria-hidden="true">✓</span> Find a test that fits your learning path</div>
          </div>
          <div className="web-home-hero-art" role="img" aria-label="Student preparing for an exam" />
        </div>
      </section>

      <div className="web-container web-home-filter-wrap">
        <WebsiteCatalogFilter
          key={initialSearch}
          categories={catalog.categories}
          initialFilters={activeFilters}
          onSubmit={applyFilters}
        />
      </div>

      {error && <div className="web-container"><p className="web-alert" role="alert">{error}</p></div>}

      <section className="web-section" id="test-series">
        <div className="web-container">
          <div className="web-section-heading">
            <div><span className="web-eyebrow">FIND YOUR NEXT PRACTICE</span><h2>Popular test series</h2><p>Explore tests currently published and available to browse.</p></div>
            <Link className="web-text-link" to="/test-series">Browse tests <span aria-hidden="true">→</span></Link>
          </div>

          {loading ? (
            <div className="web-test-grid" aria-label="Loading test series">
              {[1, 2, 3, 4].map((item) => <div className="web-test-skeleton" key={item} />)}
            </div>
          ) : catalog.testSeries.length ? (
            <>
              <div className="web-test-grid">
                {catalog.testSeries.map((series, index) => <PublicTestCard key={series._id} series={series} index={index} />)}
              </div>
              {catalog.pagination.totalPages > 1 && (
                <div className="web-pagination">
                  <span>{catalog.pagination.total} published test series</span>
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
              <h2>{appliedFilters.search ? "No matching test series" : "New test series are on the way"}</h2>
              <p>{appliedFilters.search ? "Try a different search or clear some filters." : "Published tests will appear here as soon as they are available."}</p>
            </div>
          )}
        </div>
      </section>

      {subjects.length > 0 && (
        <section className="web-section web-section--soft">
          <div className="web-container">
            <div className="web-section-heading">
              <div><span className="web-eyebrow">CHOOSE YOUR SUBJECT</span><h2>Start with what you want to learn</h2><p>Browse available practice by subject.</p></div>
              <Link className="web-text-link" to="/subjects">All subjects <span aria-hidden="true">→</span></Link>
            </div>
            <div className="web-subject-grid">
              {subjects.map((subject) => (
                <Link className="web-subject-card" to={categoryPath("subjects", subject.id)} key={subject.id}>
                  <span className="web-subject-icon" aria-hidden="true">▤</span>
                  <span><strong>{subject.displayName || subject.name}</strong><small>{subject.testCount} test{subject.testCount === 1 ? "" : "s"}</small></span>
                  <span className="web-category-arrow" aria-hidden="true">›</span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {(countries.length > 0 || grades.length > 0) && (
        <section className="web-section web-section--soft">
          <div className="web-container web-discovery-grid">
            {countries.length > 0 && (
              <div>
                <div className="web-section-heading web-section-heading--compact">
                  <div><span className="web-eyebrow">STUDY ACROSS BORDERS</span><h2>Explore by country</h2><p>Find tests available in your region.</p></div>
                  <Link className="web-text-link" to="/countries">All countries <span aria-hidden="true">→</span></Link>
                </div>
                <div className="web-discovery-list">
                  {countries.map((country) => (
                    <Link to={categoryPath("countries", country.id)} className="web-discovery-card" key={country.id}>
                      <span className="web-discovery-icon" aria-hidden="true">{country.countryCode ? String.fromCodePoint(...[...country.countryCode].map((letter) => letter.charCodeAt(0) + 127397)) : "◎"}</span>
                      <span><strong>{country.name}</strong><small>{country.testCount} test series</small></span>
                      <span aria-hidden="true">→</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
            {grades.length > 0 && (
              <div>
                <div className="web-section-heading web-section-heading--compact">
                  <div><span className="web-eyebrow">A PATH FOR EVERY STAGE</span><h2>Find your level</h2><p>Browse tests organized by grade.</p></div>
                  <Link className="web-text-link" to="/grades">All grades <span aria-hidden="true">→</span></Link>
                </div>
                <div className="web-discovery-list">
                  {grades.map((grade) => (
                    <Link to={categoryPath("grades", grade.id)} className="web-discovery-card" key={grade.id}>
                      <span className="web-discovery-icon web-discovery-icon--grade" aria-hidden="true">◆</span>
                      <span><strong>{grade.displayName || grade.name}</strong><small>{grade.testCount} test series</small></span>
                      <span aria-hidden="true">→</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      <section className="web-section">
        <div className="web-container">
          <div className="web-centered-heading">
            <span className="web-eyebrow">A PRACTICE ROUTINE THAT WORKS</span>
            <h2>Your learning journey, one step at a time</h2>
            <p>Set up your account, choose a test, and review your progress as you go.</p>
          </div>
          <div className="web-steps-grid">
            {[
              ["01", "Create your account", "Register to save your learning profile and test activity."],
              ["02", "Choose a test", "Browse by country, level, curriculum, subject, or topic."],
              ["03", "Practice and review", "Complete available tests and track your attempts."],
            ].map(([number, title, description]) => (
              <article className="web-step-card" key={number}>
                <span>{number}</span><div><h3>{title}</h3><p>{description}</p></div>
              </article>
            ))}
          </div>
          <div className="web-centered-action"><Link className="web-button" to="/register">Create your account <span aria-hidden="true">→</span></Link></div>
        </div>
      </section>

      <section className="web-section web-section--soft">
        <div className="web-container">
          <div className="web-centered-heading">
            <span className="web-eyebrow">LEARN AT YOUR OWN PACE</span>
            <h2>Make each practice session count</h2>
            <p>Use the available test series to focus your preparation and build a steady routine.</p>
          </div>
          <div className="web-benefit-grid">
            {[
              ["◷", "Timed practice", "Work through available tests with a clear time limit."],
              ["☷", "Focused questions", "Choose a subject or topic and practice with intent."],
              ["↗", "Progress tracking", "Review your saved attempts from your learner account."],
              ["◇", "Flexible learning", "Explore available levels and choose what suits you."],
            ].map(([icon, title, description]) => (
              <article className="web-benefit-card" key={title}>
                <span aria-hidden="true">{icon}</span><h3>{title}</h3><p>{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="web-section">
        <div className="web-container web-about-panel">
          <div className="web-about-art" aria-hidden="true"><span>Practice.<br />Learn.<br /><strong>Progress.</strong></span></div>
          <div className="web-about-copy">
            <span className="web-eyebrow">ABOUT {websiteName.toUpperCase()}</span>
            <h2>Build a more consistent exam practice routine.</h2>
            <p>{settings?.legal?.aboutUs || settings?.general?.description || `${websiteName} helps learners discover published test series and make practice part of their learning journey.`}</p>
            <Link className="web-text-link" to="/legal/about">Learn more about us <span aria-hidden="true">→</span></Link>
          </div>
        </div>
      </section>

      <section className="web-container web-final-cta">
        <div><h2>Start your preparation today</h2><p>Explore published tests and find a place to begin.</p></div>
        <Link className="web-button web-button--light" to="/register">Get started <span aria-hidden="true">→</span></Link>
      </section>
    </div>
  )
}

export default WebsiteHomePage
