import { useEffect, useState } from "react"
import { Link, useNavigate, useOutletContext, useParams } from "react-router-dom"
import { startAdminTestAttempt } from "../../services/adminApi"

export default function AdminTestAttemptLauncher() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { basePath = "/admin" } = useOutletContext() || {}
  const [error, setError] = useState("")

  useEffect(() => {
    let active = true
    startAdminTestAttempt(id)
      .then(({ data }) => {
        if (active) navigate(`${basePath}/test-attempt/${data.data.attempt.id || data.data.attempt._id}`, { replace: true })
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || "The test could not be started.")
      })
    return () => { active = false }
  }, [basePath, id, navigate])

  if (!error) return <main className="admin-page"><p>Starting test...</p></main>
  return (
    <main className="admin-page">
      <p className="admin-notice admin-notice--error" role="alert">{error}</p>
      <Link className="admin-button" to={`${basePath}/test-library`}>Back to Test Library</Link>
    </main>
  )
}
