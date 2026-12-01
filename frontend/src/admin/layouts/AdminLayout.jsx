import { useEffect, useState, useSyncExternalStore } from "react"
import { Outlet, useLocation, useNavigate } from "react-router-dom"
import { getCurrentUser, logoutUser } from "../../services/authService"
import LoadingSpinner from "../components/LoadingSpinner"
import getWorkspaceBasePath from "../utils/workspacePath"
import AdminHeader from "./AdminHeader"
import AdminSidebar from "./AdminSidebar"

const desktopQuery = typeof window === "undefined" ? null : window.matchMedia("(min-width: 821px)")

function subscribeToViewport(callback) {
  if (!desktopQuery) return () => {}
  desktopQuery.addEventListener("change", callback)
  return () => desktopQuery.removeEventListener("change", callback)
}

function getDesktopViewport() {
  return desktopQuery?.matches ?? true
}

function getWorkspaceRequestError(requestError, fallback) {
  if (requestError.response?.status === 429) {
    return "The workspace is temporarily busy. Please wait a moment and try again."
  }
  return requestError.response?.data?.message || fallback
}

function AdminLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const isDesktop = useSyncExternalStore(subscribeToViewport, getDesktopViewport, () => true)
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [accessRefreshError, setAccessRefreshError] = useState("")
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const isSidebarCollapsed = isDesktop && sidebarCollapsed

  useEffect(() => {
    let active = true
    getCurrentUser()
      .then(({ data }) => {
        if (!active) return
        if (!["admin", "tutor"].includes(data.user.role)) {
          navigate("/dashboard", { replace: true })
          return
        }
        setUser(data.user)
      })
      .catch((requestError) => {
        if (!active) return
        if (requestError.response?.status === 401) {
          navigate("/login", { replace: true })
        } else if (requestError.response?.status === 403) {
          navigate("/dashboard", { replace: true })
        } else {
          setError(getWorkspaceRequestError(requestError, "Admin account could not be loaded."))
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [navigate])

  useEffect(() => {
    if (!user || user.isSuperAdmin) return undefined
    let active = true
    async function refreshAccess() {
      if (document.visibilityState === "hidden") return
      try {
        const { data } = await getCurrentUser()
        if (!active) return
        if (!["admin", "tutor"].includes(data.user.role)) {
          navigate("/dashboard", { replace: true })
          return
        }
        setUser(data.user)
        setAccessRefreshError("")
      } catch (requestError) {
        if (!active) return
        if (requestError.response?.status === 401) {
          navigate("/login", { replace: true })
          return
        }
        setAccessRefreshError(getWorkspaceRequestError(requestError, "Workspace permissions could not be refreshed."))
      }
    }

    window.addEventListener("focus", refreshAccess)
    return () => {
      active = false
      window.removeEventListener("focus", refreshAccess)
    }
  }, [navigate, user])

  useEffect(() => {
    if (!user) return
    const currentBasePath = `/${location.pathname.split("/")[1] || ""}`
    const expectedBasePath = getWorkspaceBasePath(user)
    if (currentBasePath === expectedBasePath) return

    const remainingPath = location.pathname.slice(currentBasePath.length)
    navigate(`${expectedBasePath}${remainingPath}${location.search}${location.hash}`, {
      replace: true,
      state: location.state,
    })
  }, [location.hash, location.pathname, location.search, location.state, navigate, user])

  async function handleLogout() {
    setSigningOut(true)
    try {
      await logoutUser()
      navigate("/login", { replace: true })
    } catch (logoutError) {
      setError(logoutError.response?.data?.message || "Sign out failed. Please try again.")
      setSigningOut(false)
    }
  }

  function toggleSidebar() {
    if (isDesktop) {
      setSidebarCollapsed((current) => !current)
      return
    }
    setSidebarOpen(true)
  }

  if (loading) return <LoadingSpinner label="Checking your workspace access..." />
  if (!user && !error) return null
  if (error) {
    return (
      <main className="admin-standalone-message">
        <p role="alert">{error}</p>
        <button className="admin-button admin-button--primary" type="button" onClick={() => window.location.reload()}>
          Try again
        </button>
      </main>
    )
  }

  return (
    <div className={`admin-app${isSidebarCollapsed ? " admin-app--sidebar-collapsed" : ""}`}>
      <AdminSidebar
        user={user}
        basePath={getWorkspaceBasePath(user)}
        open={sidebarOpen}
        collapsed={isSidebarCollapsed}
        onNavigate={() => setSidebarOpen(false)}
      />
      <div className="admin-main">
        <AdminHeader
          user={user}
          basePath={getWorkspaceBasePath(user)}
          sidebarCollapsed={isSidebarCollapsed}
          sidebarOpen={sidebarOpen}
          isDesktop={isDesktop}
          onMenuToggle={toggleSidebar}
          onLogout={handleLogout}
          signingOut={signingOut}
        />
        <main className="admin-content">
          {accessRefreshError && <p className="admin-notice admin-notice--error" role="alert">{accessRefreshError}</p>}
          <Outlet context={{ user, basePath: getWorkspaceBasePath(user) }} />
        </main>
      </div>
    </div>
  )
}

export default AdminLayout
