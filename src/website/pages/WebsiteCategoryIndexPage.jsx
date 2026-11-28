import { Link } from "react-router-dom"
import { catalogTypes, categoryPath } from "../catalogMetadata"
import usePublicCatalog from "../hooks/usePublicCatalog"

function countryFlag(code) {
  if (!code || !/^[A-Z]{2}$/.test(code)) return ""
  return String.fromCodePoint(...[...code].map((letter) => letter.charCodeAt(0) + 127397))
}

function WebsiteCategoryIndexPage({ type }) {
  const metadata = catalogTypes[type]
  const { catalog, loading, error } = usePublicCatalog({ limit: 1 })
  const categories = catalog.categories[type] || []

  return (
    <div className="web-page">
      <div className="web-container">
        <nav className="web-breadcrumb" aria-label="Breadcrumb">
          <Link to="/">Home</Link><span aria-hidden="true">/</span><span>{metadata.label}</span>
        </nav>
        <header className="web-page-heading">
          <span className="web-eyebrow">EXPLORE BY {metadata.label.toUpperCase()}</span>
          <h1>{metadata.label} for focused practice</h1>
          <p>{metadata.description} Choose an option below to see its available test series.</p>
        </header>

        {error && <p className="web-alert" role="alert">{error}</p>}
        {loading ? (
          <div className="web-category-grid" aria-label={`Loading ${metadata.label.toLowerCase()}`}>
            {[1, 2, 3, 4].map((item) => <div className="web-category-skeleton" key={item} />)}
          </div>
        ) : categories.length ? (
          <div className="web-category-grid">
            {categories.map((category) => (
              <Link className="web-category-card" to={categoryPath(type, category.id)} key={category.id}>
                <span className="web-category-icon" aria-hidden="true">
                  {type === "countries" ? countryFlag(category.countryCode) || "◎" : type === "subjects" ? "▤" : type === "topics" ? "✦" : "◆"}
                </span>
                <span className="web-category-copy">
                  <strong>{category.name}</strong>
                  <small>{category.testCount} published test{category.testCount === 1 ? "" : "s"}</small>
                </span>
                <span className="web-category-arrow" aria-hidden="true">→</span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="web-empty-state">
            <span aria-hidden="true">✦</span>
            <h2>No {metadata.label.toLowerCase()} to show yet</h2>
            <p>Published test series will appear here when they are available.</p>
            <Link className="web-button" to="/">Browse the website</Link>
          </div>
        )}
      </div>
    </div>
  )
}

export default WebsiteCategoryIndexPage
