import { useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import useSiteSettings from "../../services/useSiteSettings"

const socialFields = [
  ["Facebook", "facebookUrl"],
  ["Instagram", "instagramUrl"],
  ["YouTube", "youtubeUrl"],
  ["LinkedIn", "linkedinUrl"],
  ["X", "xUrl"],
]

function WebsiteHeader() {
  const { settings } = useSiteSettings()
  const location = useLocation()
  const navigate = useNavigate()
  const [menuState, setMenuState] = useState({ path: location.pathname, open: false })
  const [search, setSearch] = useState("")
  const menuOpen = menuState.path === location.pathname && menuState.open
  const websiteName = settings?.general?.websiteName || "Kiya Learning"
  const logo = settings?.branding?.logoUrl || "/kiya-learning-logo.jpg"
  const socials = socialFields.filter(([, key]) => settings?.social?.[key])

  function submitSearch(event) {
    event.preventDefault()
    const query = search.trim()
    navigate(query ? `/?search=${encodeURIComponent(query)}#test-series` : "/#test-series")
    setMenuState({ path: location.pathname, open: false })
  }

  return (
    <header className="web-header">
      <div className="web-topbar">
        <div className="web-container web-topbar-inner">
          <div className="web-contact-strip">
            {settings?.contact?.phoneNumber && (
              <a href={`tel:${settings.contact.phoneNumber}`}>☎ <span>{settings.contact.phoneNumber}</span></a>
            )}
            {settings?.contact?.contactEmail && (
              <a href={`mailto:${settings.contact.contactEmail}`}>✉ <span>{settings.contact.contactEmail}</span></a>
            )}
          </div>
          <div className="web-social-strip" aria-label="Social media">
            {socials.map(([label, key]) => (
              <a key={key} href={settings.social[key]} target="_blank" rel="noreferrer" aria-label={label}>
                {label.slice(0, 1)}
              </a>
            ))}
          </div>
        </div>
      </div>

      <div className="web-main-header">
        <div className="web-container web-header-inner">
          <Link className="web-brand" to="/" aria-label={`${websiteName} home`}>
            <img src={logo} alt={websiteName} />
          </Link>

          <button
            className="web-menu-toggle"
            type="button"
            aria-expanded={menuOpen}
            aria-controls="website-navigation"
            onClick={() => setMenuState({ path: location.pathname, open: !menuOpen })}
          >
            <span className="web-menu-toggle-icon" aria-hidden="true">{menuOpen ? "×" : "☰"}</span>
            <span className="web-sr-only">{menuOpen ? "Close menu" : "Open menu"}</span>
          </button>

          <nav id="website-navigation" className={`web-navigation${menuOpen ? " is-open" : ""}`} aria-label="Main navigation">
            <Link to="/">Home</Link>
            <Link to="/countries">Countries</Link>
            <Link to="/grades">Grades</Link>
            <Link to="/curriculums">Curriculum</Link>
            <Link to="/subjects">Subjects</Link>
            <Link to="/topics">Test Topics</Link>
          </nav>

          <div className={`web-header-actions${menuOpen ? " is-open" : ""}`}>
            <form className="web-header-search" onSubmit={submitSearch} role="search">
              <label className="web-sr-only" htmlFor="website-header-search">Search tests</label>
              <input
                id="website-header-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search tests"
              />
              <button type="submit" aria-label="Search tests">⌕</button>
            </form>
            <Link className="web-login-link" to="/login">Log in</Link>
            <Link className="web-button web-button--small" to="/register">Create account</Link>
          </div>
        </div>
      </div>
    </header>
  )
}

export default WebsiteHeader
