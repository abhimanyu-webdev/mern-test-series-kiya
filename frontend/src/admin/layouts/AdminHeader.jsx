import { useLocation } from "react-router-dom"
import { settingsSectionByKey } from "../pages/settings/settingsMetadata"

const pageNames = {
  "": "Dashboard",
  "/students": "Students",
  "/students/new": "Create Student",
  "/teachers": "Teachers",
  "/teachers/new": "Create Teacher",
  "/users": "Users",
  "/users/new": "Create User",
  "/countries": "Countries",
  "/grades": "Grades",
  "/curriculums": "Curriculums",
  "/subjects": "Subjects",
  "/topics": "Test Topics",
  "/test-series": "Test Series",
  "/test-library": "Test Library",
  "/questions": "Question Bank",
  "/attempt-reviews": "Attempt Reviews",
  "/roles-permissions": "Roles & Permissions",
}

function AdminHeader({
  user,
  basePath,
  sidebarCollapsed,
  sidebarOpen,
  isDesktop,
  onMenuToggle,
  onLogout,
  signingOut,
}) {
  const location = useLocation()
  const workspaceRoute = location.pathname.slice(basePath.length)
  const title = pageNames[workspaceRoute]
    || (workspaceRoute.startsWith("/settings/")
      ? settingsSectionByKey[workspaceRoute.split("/").pop()]?.label
      : "")
    || (workspaceRoute.startsWith("/test-series/") ? "Test Series" : "")
    || (workspaceRoute.startsWith("/questions/") ? "Question Bank" : "")
    || (workspaceRoute.startsWith("/attempt-reviews/") ? "Attempt Review" : "")
    || (user.adminRole?.name || "Workspace")
  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase()

  return (
    <header className="admin-topbar">
      <div className="admin-topbar-left">
        <button
          className="admin-menu-toggle"
          type="button"
          aria-label={isDesktop ? (sidebarCollapsed ? "Expand navigation" : "Collapse navigation") : "Open navigation"}
          aria-controls="admin-sidebar"
          aria-expanded={isDesktop ? !sidebarCollapsed : sidebarOpen}
          onClick={onMenuToggle}
        >
          <span />
          <span />
          <span />
        </button>
        <a
          className="admin-website-link"
          aria-label="View website"
          href="/"
          target="_blank"
          rel="noopener noreferrer"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 3h7v7M10 14 21 3" />
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
          </svg>
          <span>View website</span>
        </a>
        <div className="admin-topbar-crumb">
          <span>Workspace</span>
          <span aria-hidden="true">/</span>
          <strong>{title}</strong>
        </div>
      </div>
      <div className="admin-topbar-actions">
        <span className="admin-topbar-user">
          <span className="admin-topbar-avatar">{initials}</span>
          <span>{user.name}</span>
        </span>
        <button className="admin-signout" type="button" onClick={onLogout} disabled={signingOut}>
          {signingOut ? "Signing out..." : "Sign out"}
        </button>
      </div>
    </header>
  )
}

export default AdminHeader
