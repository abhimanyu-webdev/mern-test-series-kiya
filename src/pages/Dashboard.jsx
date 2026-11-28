import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import getWorkspaceBasePath from "../admin/utils/workspacePath"
import { getCurrentUser } from "../services/authService"
import "./Dashboard.css"

function Dashboard() {
  const navigate = useNavigate()
  const [message, setMessage] = useState("")

  useEffect(() => {
    let active = true
    getCurrentUser()
      .then(({ data }) => {
        if (!active) return
        const rolePath = data.user.role === "student"
          ? "/student"
          : getWorkspaceBasePath(data.user)
        navigate(rolePath, { replace: true })
      })
      .catch((error) => {
        if (!active) return
        if (error.response?.status === 401) {
          navigate("/login", { replace: true })
        } else {
          setMessage(error.response?.data?.message || "We couldn't load your account. Please try again.")
        }
      })

    return () => {
      active = false
    }
  }, [navigate])

  if (message) {
    return (
      <main className="dashboard-loading">
        <p className="dashboard-error" role="alert">{message}</p>
        <button className="dashboard-button" type="button" onClick={() => window.location.reload()}>
          Try again
        </button>
      </main>
    )
  }

  return (
    <main className="dashboard-loading" aria-live="polite">
      <span className="dashboard-spinner" />
      <p>Opening your Kiya Learning workspace...</p>
    </main>
  )
}

export default Dashboard
