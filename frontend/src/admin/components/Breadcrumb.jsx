import { Link } from "react-router-dom"

function Breadcrumb({ current, parent, parentTo = "/admin/settings/general" }) {
  return (
    <nav className="admin-breadcrumb" aria-label="Breadcrumb">
      <Link to="/admin">Dashboard</Link>
      {parent && (
        <>
          <span aria-hidden="true">/</span>
          <Link to={parentTo}>{parent}</Link>
        </>
      )}
      {current && (
        <>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{current}</span>
        </>
      )}
    </nav>
  )
}

export default Breadcrumb
