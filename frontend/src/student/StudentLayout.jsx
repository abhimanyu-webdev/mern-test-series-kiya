import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom"
import { getCurrentUser, logoutUser } from "../services/authService"
import useSiteSettings from "../services/useSiteSettings"
import { getStudentWallet } from "./studentApi"
import "./student.css"

const desktopQuery = typeof window === "undefined" ? null : window.matchMedia("(min-width: 861px)")
const todayLabel = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(new Date())
const currentYear = new Date().getFullYear()

function subscribeToViewport(callback) {
  if (!desktopQuery) return () => {}
  desktopQuery.addEventListener("change", callback)
  return () => desktopQuery.removeEventListener("change", callback)
}

function getDesktopViewport() {
  return desktopQuery?.matches ?? true
}

const navigationSections = [
  {
    label: "LEARNING",
    links: [
      { label: "Dashboard", to: "/student", icon: "home", end: true },
      { label: "Test Library", to: "/student/library", icon: "library", end: true },
      { label: "Attempted tests", to: "/student/attempts", icon: "attempts" },
      { label: "Certificates", to: "/student/certificates", icon: "certificate" },
    ],
  },
  {
    label: "ACCOUNT",
    links: [
      { label: "Wallet & credits", to: "/student/wallet", icon: "wallet", end: true },
      { label: "My profile", to: "/student/profile", icon: "profile", end: true },
    ],
  },
]

function StudentIcon({ name }) {
  const iconPaths = {
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></>,
    library: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5z" /><path d="M4 16.5A2.5 2.5 0 0 1 6.5 14H20M8 7h8M8 10h6" /></>,
    attempts: <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4.5h6M9 10h6M9 14h6M9 18h3" /><path d="M8 2h8v4H8z" /></>,
    certificate: <><path d="M7 3h10v13H7zM9 7h6M9 10h6" /><path d="m9 16-2 5 5-2 5 2-2-5" /></>,
    wallet: <><rect x="3" y="5" width="18" height="15" rx="2" /><path d="M3 9h18M16 14h2" /><path d="M6 5V3h12v2" /></>,
    profile: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    signout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" /></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
    external: <><path d="M14 3h7v7M10 14 21 3" /><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
  }

  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {iconPaths[name]}
    </svg>
  )
}

function getPageTitle(pathname) {
  if (pathname === "/student") return "Dashboard"
  if (pathname.startsWith("/student/library")) return "Test Library"
  if (pathname.startsWith("/student/attempts")) return "Attempted tests"
  if (pathname.startsWith("/student/certificates")) return "Certificates"
  if (pathname.startsWith("/student/wallet")) return "Wallet & credits"
  if (pathname.startsWith("/student/profile")) return "My profile"
  if (pathname.startsWith("/student/tests")) return "Test details"
  return "Dashboard"
}

function StudentLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const { settings: siteSettings } = useSiteSettings()
  const initialPath = useRef(location.pathname)
  const isDesktop = useSyncExternalStore(subscribeToViewport, getDesktopViewport, () => true)
  const [user, setUser] = useState(null)
  const [wallet, setWallet] = useState(null)
  const [walletError, setWalletError] = useState("")
  const [error, setError] = useState("")
  const [signingOut, setSigningOut] = useState(false)
  const [sidebarState, setSidebarState] = useState(() => ({
    pathname: location.pathname,
    isDesktop,
    expanded: isDesktop,
  }))
  const sidebarExpanded = sidebarState.pathname === location.pathname && sidebarState.isDesktop === isDesktop
    ? sidebarState.expanded
    : isDesktop
  const pageTitle = getPageTitle(location.pathname)

  useEffect(() => {
    let active = true
    getCurrentUser()
      .then(({ data }) => {
        if (!active) return
        if (data.user.role !== "student") {
          navigate(data.user.role === "admin" ? "/admin" : "/teacher", { replace: true })
          return
        }
        setUser(data.user)
      })
      .catch((requestError) => {
        if (!active) return
        if (requestError.response?.status === 401) {
          navigate("/login", { replace: true, state: { from: initialPath.current } })
        } else {
          setError(requestError.response?.data?.message || "Your student workspace could not be loaded.")
        }
      })

    return () => {
      active = false
    }
  }, [navigate])

  useEffect(() => {
    if (!user) return undefined
    let active = true
    const refreshWallet = () => {
      getStudentWallet()
        .then(({ data }) => {
          if (!active) return
          setWallet(data.data.wallet)
          setWalletError("")
        })
        .catch((requestError) => {
          if (active) setWalletError(requestError.response?.data?.message || "Wallet information could not be loaded.")
        })
    }
    refreshWallet()
    window.addEventListener("student-wallet-updated", refreshWallet)
    return () => {
      active = false
      window.removeEventListener("student-wallet-updated", refreshWallet)
    }
  }, [location.pathname, user])

  async function handleLogout() {
    setSigningOut(true)
    setError("")
    try {
      await logoutUser()
      navigate("/login", { replace: true })
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Sign out failed. Please try again.")
      setSigningOut(false)
    }
  }

  if (error && !user) {
    return <main className="student-loading"><p className="student-notice student-notice--error" role="alert">{error}</p></main>
  }
  if (!user) {
    return <main className="student-loading" aria-live="polite"><span className="student-spinner" /><p>Loading your workspace...</p></main>
  }

  if (siteSettings?.security?.websiteStatus === "maintenance") {
    return (
      <main className="student-maintenance">
        <div>
          <span>WEBSITE MAINTENANCE</span>
          <h1>{siteSettings.general.websiteName} is getting an update</h1>
          <p>{siteSettings.security.maintenanceMessage}</p>
          <Link to="/login">Return to sign in</Link>
        </div>
      </main>
    )
  }

  const websiteName = siteSettings?.general?.websiteName || "Kiya Learning"
  const logo = siteSettings?.branding?.logoUrl || "/kiya-learning-logo.jpg"
  const pendingAssignments = wallet?.assignments.filter((assignment) => assignment.status === "assigned") || []
  const isTakingAssignedTest = pendingAssignments.some((assignment) => (
    assignment.attemptStatus === "in_progress"
    && location.pathname === `/student/attempts/${assignment.attemptId}`
  ))
  const isViewingAssignedTest = pendingAssignments.some((assignment) => (
    location.pathname === `/student/tests/${assignment.testSeries?.id}`
  ))
  const showAssignmentGate = pendingAssignments.length > 0 && !isTakingAssignedTest && !isViewingAssignedTest

  return (
    <div className={`student-app${sidebarExpanded ? " student-app--sidebar-expanded" : " student-app--sidebar-closed"}`}>
      <header className="student-header">
        <div className="student-header-brand">
          <Link className="student-brand" to="/student" aria-label={`${websiteName} student home`}>
            <img src={logo} alt="" />
          </Link>
        </div>
        <div className="student-header-main">
          <button
            className="student-menu-toggle"
            type="button"
            aria-label={sidebarExpanded ? "Collapse navigation" : "Open navigation"}
            aria-controls="student-sidebar"
            aria-expanded={sidebarExpanded}
            onClick={() => setSidebarState({ pathname: location.pathname, isDesktop, expanded: !sidebarExpanded })}
          >
            <StudentIcon name="menu" />
          </button>
          <Link className="student-mobile-brand" to="/student">{websiteName}</Link>
          <a className="student-website-link" href="/">
            <StudentIcon name="external" /> <span>View website</span>
          </a>
          <span className="student-header-spacer" />
          <time className="student-header-date">{todayLabel}</time>
          <Link className="student-wallet-link" to="/student/wallet">
            <StudentIcon name="wallet" /><span>{wallet ? `${wallet.balance} tokens` : "Wallet & credits"}</span>
          </Link>
          <Link className="student-header-profile" to="/student/profile" aria-label={`Profile: ${user.name}`}>
            <span className="student-avatar" aria-hidden="true">{user.name.slice(0, 1).toUpperCase()}</span>
            <span className="student-account-name">{user.name}</span>
          </Link>
        </div>
      </header>

      <div className="student-body">
        <aside className="student-sidebar" id="student-sidebar" aria-label="Student navigation">
          <div className="student-sidebar-scroll">
            <div className="student-sidebar-caption">STUDENT PORTAL</div>
            {navigationSections.map((section) => (
              <div className="student-sidebar-section" key={section.label}>
                <h2>{section.label}</h2>
                <nav aria-label={section.label.toLowerCase()}>
                  {section.links.map((item) => (
                    <NavLink
                      className={({ isActive }) => `student-sidebar-link${isActive ? " active" : ""}`}
                      end={item.end}
                      key={item.to}
                      onClick={() => {
                        if (!isDesktop) setSidebarState({ pathname: location.pathname, isDesktop, expanded: false })
                      }}
                      to={item.to}
                      title={item.label}
                    >
                      <StudentIcon name={item.icon} />
                      <span>{item.label}</span>
                    </NavLink>
                  ))}
                </nav>
              </div>
            ))}
          </div>
          <div className="student-sidebar-footer">
            <Link className="student-sidebar-profile" to="/student/profile" title={user.name}>
              <span className="student-avatar" aria-hidden="true">{user.name.slice(0, 1).toUpperCase()}</span>
              <span><strong>{user.name}</strong><small>Student account</small></span>
              <span className="student-sidebar-online" aria-label="Online" />
            </Link>
            <button
              className="student-sidebar-signout"
              type="button"
              onClick={handleLogout}
              disabled={signingOut}
              title={signingOut ? "Signing out" : "Sign out"}
            >
              <StudentIcon name="signout" /><span>{signingOut ? "Signing out..." : "Sign out"}</span>
            </button>
          </div>
        </aside>
        {sidebarExpanded && (
          <button
            className="student-sidebar-backdrop"
            type="button"
            aria-label="Close navigation"
            onClick={() => setSidebarState({ pathname: location.pathname, isDesktop, expanded: false })}
          />
        )}
        <div className="student-main-area">
          {error && <p className="student-notice student-notice--error student-global-notice" role="alert">{error}</p>}
          {walletError && <p className="student-notice student-notice--error student-global-notice" role="alert">{walletError}</p>}
          <div className="student-pagebar">
            <h1>{pageTitle}</h1>
            <nav aria-label="Breadcrumb"><Link to="/student">Home</Link><span aria-hidden="true">›</span><span>{pageTitle}</span></nav>
          </div>
          <Outlet context={{ user }} />
          <footer className="student-footer">
            <span>{siteSettings?.legal?.copyrightText || `© ${currentYear} ${websiteName}`}</span>
            <nav aria-label="Legal information">
              <Link to="/legal/privacy-policy">Privacy</Link>
              <Link to="/legal/terms-and-conditions">Terms</Link>
              <Link to="/legal/refund-policy">Refund policy</Link>
            </nav>
          </footer>
        </div>
      </div>
      {showAssignmentGate && (
        <div className="student-assignment-gate" role="presentation">
          <section className="student-assignment-gate-card" role="alertdialog" aria-modal="true" aria-labelledby="student-assignment-gate-title">
            <span className="student-assignment-gate-icon" aria-hidden="true">!</span>
            <span className="student-eyebrow">REQUIRED BEFORE OTHER TESTS</span>
            <h2 id="student-assignment-gate-title">Complete your assigned tests first</h2>
            <p>Your administrator assigned these tests. Finish every assigned test to unlock the rest of the library.</p>
            <div className="student-assignment-gate-list">
              {pendingAssignments.map((assignment) => (
                <article key={assignment.id}>
                  <span>
                    <strong>{assignment.testSeries?.title || "Assigned test"}</strong>
                    <small>{assignment.testSeries?.tokenCost ?? 0} tokens · {assignment.testSeries?.durationMinutes ?? 0} min</small>
                  </span>
                  <Link
                    className="student-button student-button--primary"
                    to={assignment.attemptStatus === "in_progress" && assignment.attemptId
                      ? `/student/attempts/${assignment.attemptId}`
                      : `/student/tests/${assignment.testSeries?.id}`}
                  >
                    {assignment.attemptStatus === "in_progress" ? "Resume" : "Open test"}
                  </Link>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

export default StudentLayout
