import { useState } from "react"
import { NavLink, useLocation } from "react-router-dom"
import useSiteSettings from "../../services/useSiteSettings"
import { settingsSections } from "../pages/settings/settingsMetadata"

const menuSections = [
  {
    label: "Workspace",
    items: [
      { label: "Dashboard", to: "/admin", icon: "dashboard", end: true, permission: "dashboard.view" },
      { label: "Test Library", to: "/admin/test-library", icon: "library", permission: "testLibrary.view" },
    ],
  },
  {
    label: "Test management",
    items: [
      { label: "Test series", to: "/admin/test-series", icon: "series", permission: "testSeries.view" },
      { label: "Question bank", to: "/admin/questions", icon: "questions", permission: "questions.view" },
      { label: "Attempt reviews & results", to: "/admin/attempt-reviews", icon: "review", permission: "attemptReviews.view" },
    ],
  },
  {
    label: "User Management",
    items: [
      { label: "Students", to: "/admin/students", icon: "student", permission: "students.view" },
      { label: "Teachers", to: "/admin/teachers", icon: "student", permission: "teachers.view" },
      { label: "Users", to: "/admin/users", icon: "access", superAdmin: true },
    ],
  },
  {
    label: "Academic management",
    items: [
      { label: "Countries", to: "/admin/countries", icon: "globe", permission: "countries.view" },
      { label: "Grades", to: "/admin/grades", icon: "layers", permission: "grades.view" },
      { label: "Curriculums", to: "/admin/curriculums", icon: "book", permission: "curriculums.view" },
      { label: "Subjects", to: "/admin/subjects", icon: "grid", permission: "subjects.view" },
      { label: "Test topics", to: "/admin/topics", icon: "topic", permission: "topics.view" },
    ],
  },
  {
    label: "Access control",
    items: [
      {
        key: "settings",
        label: "Website Settings",
        to: "/admin/settings/general",
        icon: "settings",
        permission: "settings.view",
        children: settingsSections.map(({ key, label }) => ({ label, to: `/admin/settings/${key}` })),
      },
      { label: "Roles & Permissions", to: "/admin/roles-permissions", icon: "access", superAdmin: true },
    ],
  },
]

const iconPaths = {
  dashboard: "M3 3h7v7H3z M14 3h7v5h-7z M14 12h7v9h-7z M3 14h7v7H3z",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M3 12h18 M12 3a15 15 0 0 1 0 18 M12 3a15 15 0 0 0 0 18",
  layers: "m12 3 9 5-9 5-9-5 9-5z M3 12l9 5 9-5 M3 16l9 5 9-5",
  book: "M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z M4 4.5v17 M8 6h8",
  grid: "M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z",
  topic: "M5 4h14v16H5z M8 8h8 M8 12h8 M8 16h5",
  library: "M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5z M4 16.5A2.5 2.5 0 0 1 6.5 14H20 M8 7h8 M8 10h6",
  series: "M4 4h16v16H4z M8 8h8 M8 12h8 M8 16h5",
  questions: "M12 18h.01 M9.5 9a2.5 2.5 0 1 1 4.1 1.9c-.9.7-1.6 1.2-1.6 2.6 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z",
  review: "M8 5h11v16H5V5h2 M9 3h6v4H9z M8 12l2 2 4-4 M8 17h8",
  settings: "M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-1.7 2.94-.08-.02a1.7 1.7 0 0 0-1.82.73l-.04.07h-3.4l-.04-.07a1.7 1.7 0 0 0-1.82-.73l-.08.02-1.7-2.94.06-.06A1.7 1.7 0 0 0 9.5 15l-.08-.04v-3.4l.08-.04a1.7 1.7 0 0 0-.34-1.88l-.06-.06 1.7-2.94.08.02a1.7 1.7 0 0 0 1.82-.73l.04-.07h3.4l.04.07a1.7 1.7 0 0 0 1.82.73l.08-.02 1.7 2.94-.06.06A1.7 1.7 0 0 0 19.4 11.5l.08.04v3.4z",
  access: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M20 8v6 M17 11h6",
  student: "M16 21v-2a4 4 0 0 0-3-3.87 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M20 21v-2a4 4 0 0 0-3-3.87",
}

function canOpenMenuItem(item, user) {
  if (item.superAdmin) return user.isSuperAdmin
  return !item.permission || user.isSuperAdmin || user.permissions?.includes(item.permission)
}

function AdminIcon({ name }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={iconPaths[name]} />
    </svg>
  )
}

function AdminSidebar({ user, basePath, open, collapsed, onNavigate }) {
  const location = useLocation()
  const [openGroups, setOpenGroups] = useState({
    settings: location.pathname.startsWith(`${basePath}/settings/`),
  })
  const { settings: siteSettings } = useSiteSettings()
  const visibleSections = menuSections
    .map((section) => ({
      ...section,
      items: section.items
        .map((item) => item.children
          ? {
            ...item,
            to: `${basePath}${item.to.slice("/admin".length)}`,
            children: item.children
              .filter((child) => canOpenMenuItem(child, user))
              .map((child) => ({ ...child, to: `${basePath}${child.to.slice("/admin".length)}` })),
          }
          : item)
        .filter((item) => item.children
          ? item.children.length > 0 && canOpenMenuItem(item, user)
          : canOpenMenuItem(item, user)),
    }))
    .filter((section) => section.items.length > 0)
    .map((section) => ({
      ...section,
      items: section.items.map((item) => item.children || !item.to
        ? item
        : { ...item, to: `${basePath}${item.to.slice("/admin".length)}` }),
    }))
  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase()

  return (
    <>
      {open && (
        <button
          className="admin-overlay"
          type="button"
          aria-label="Close navigation"
          onClick={onNavigate}
        />
      )}
      <aside id="admin-sidebar" className={`admin-sidebar${open ? " admin-sidebar--open" : ""}`}>
        <NavLink className="admin-logo" to={basePath} aria-label="Kiya Learning workspace home" onClick={onNavigate}>
          <img
            src={siteSettings?.branding?.adminLogoUrl || siteSettings?.branding?.logoUrl || "/kiya-learning-logo.jpg"}
            alt={siteSettings?.general?.websiteName || "Kiya Learning"}
          />
        </NavLink>
        <div className="admin-sidebar-caption">
          {user.adminRole?.name ? `${user.adminRole.name.toUpperCase()} WORKSPACE` : user.role === "tutor" ? "TEACHER WORKSPACE" : "ADMIN CONSOLE"}
        </div>
        <nav className="admin-navigation" aria-label="Workspace navigation">
          {visibleSections.map((section) => (
            <section className="admin-nav-section" key={section.label}>
              {section.label && <p>{section.label}</p>}
              {section.items.map((item) => item.children ? (
                <div className="admin-nav-group" key={item.key || item.label}>
                  <button
                    className={`admin-nav-item admin-nav-toggle${item.children.some((child) => location.pathname === child.to || location.pathname.startsWith(`${child.to}/`)) ? " admin-nav-item--active" : ""}`}
                    type="button"
                    title={item.label}
                    aria-label={item.label}
                    aria-expanded={Boolean(openGroups[item.key])}
                    aria-controls={`admin-${item.key}-submenu`}
                    onClick={() => setOpenGroups((current) => ({
                      ...current,
                      [item.key]: collapsed || !current[item.key],
                    }))}
                  >
                    <AdminIcon name={item.icon} />
                    <span>{item.label}</span>
                    <span className={`admin-nav-chevron${openGroups[item.key] ? " admin-nav-chevron--open" : ""}`} aria-hidden="true">⌄</span>
                  </button>
                  {openGroups[item.key] && (
                    <div className="admin-nav-submenu" id={`admin-${item.key}-submenu`}>
                      {item.children.map((child) => (
                        <NavLink
                          className={({ isActive }) => `admin-nav-subitem${isActive ? " admin-nav-subitem--active" : ""}`}
                          key={child.to}
                          to={child.to}
                          onClick={onNavigate}
                        >
                          {child.label}
                        </NavLink>
                      ))}
                    </div>
                  )}
                </div>
              ) : item.upcoming ? (
                <button className="admin-nav-item" key={item.label} type="button" disabled>
                  <AdminIcon name={item.icon} />
                  <span>{item.label}</span>
                  <small>SOON</small>
                </button>
              ) : (
                <NavLink
                  className={({ isActive }) => `admin-nav-item${isActive ? " admin-nav-item--active" : ""}`}
                  end={item.end}
                  key={item.label}
                  to={item.to}
                  title={item.label}
                  aria-label={item.label}
                  onClick={onNavigate}
                >
                  <AdminIcon name={item.icon} />
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </section>
          ))}
        </nav>
        <div className="admin-sidebar-footer">
          <span className="admin-sidebar-avatar">{initials}</span>
          <span className="admin-sidebar-account">
            <strong>{user.name}</strong>
            <small>{user.isSuperAdmin ? "Super Admin" : user.adminRole?.name || (user.role === "tutor" ? "Teacher" : "Administrator")}</small>
          </span>
          <span className="admin-online-dot" aria-label="Online" />
        </div>
      </aside>
    </>
  )
}

export default AdminSidebar
