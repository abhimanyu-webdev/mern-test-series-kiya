import { Navigate, useOutletContext } from "react-router-dom"

const landingPages = [
  ["teachers.view", "/teachers"],
  ["teachers.create", "/teachers/new"],
  ["students.view", "/students"],
  ["students.create", "/students/new"],
  ["countries.view", "/countries"],
  ["grades.view", "/grades"],
  ["curriculums.view", "/curriculums"],
  ["subjects.view", "/subjects"],
  ["topics.view", "/topics"],
  ["testSeries.view", "/test-series"],
  ["questions.view", "/questions"],
  ["attemptReviews.view", "/attempt-reviews"],
  ["settings.view", "/settings/general"],
]

function AdminPermissionGate({ permission, superAdmin = false, children }) {
  const { user, basePath } = useOutletContext()
  const landingPage = landingPages.find(([key]) => user.permissions?.includes(key))?.[1]
  const hasAccess = superAdmin
    ? user.isSuperAdmin
    : user.isSuperAdmin || user.permissions?.includes(permission)

  if (hasAccess) return children
  if (permission === "dashboard.view" && landingPage) return <Navigate to={`${basePath}${landingPage}`} replace />

  return (
    <section className="admin-panel admin-access-denied" role="alert">
      <span>ACCESS RESTRICTED</span>
      <h1>You do not have permission to open this page.</h1>
      <p>Ask a Super Admin to update your role permissions.</p>
    </section>
  )
}

export default AdminPermissionGate
