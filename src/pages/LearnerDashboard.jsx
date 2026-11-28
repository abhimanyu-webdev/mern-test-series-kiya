import { useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { getCurrentUser, logoutUser } from "../services/authService"
import "./Dashboard.css"

function LearnerDashboard({ role }) {
  const navigate = useNavigate()
  const [user, setUser] = useState(null)
  const [message, setMessage] = useState("")
  const [signingOut, setSigningOut] = useState(false)

  useEffect(() => {
    let active = true
    getCurrentUser()
      .then(({ data }) => {
        if (!active) return
        if (data.user.role !== role) {
          navigate("/dashboard", { replace: true })
          return
        }
        setUser(data.user)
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
  }, [navigate, role])

  async function handleLogout() {
    setSigningOut(true)
    setMessage("")
    try {
      await logoutUser()
      navigate("/login", { replace: true })
    } catch (error) {
      setMessage(error.response?.data?.message || "Sign out failed. Please try again.")
      setSigningOut(false)
    }
  }

  if (message) {
    return (
      <main className="dashboard-loading">
        <p className="dashboard-error" role="alert">{message}</p>
      </main>
    )
  }

  if (!user) {
    return (
      <main className="dashboard-loading" aria-live="polite">
        <span className="dashboard-spinner" />
        <p>Loading your workspace...</p>
      </main>
    )
  }

  const isTutor = role === "tutor"

  return (
    <main className="learner-page">
      <header className="learner-header">
        <Link to="/dashboard" aria-label="Kiya Learning home">
          <img src="/kiya-learning-logo.jpg" alt="Kiya Learning" />
        </Link>
        <div className="learner-user">
          <span>{user.name}</span>
          <button type="button" onClick={handleLogout} disabled={signingOut}>
            {signingOut ? "Signing out..." : "Sign out"}
          </button>
        </div>
      </header>
      <section className="learner-content">
        <span className="learner-role">{isTutor ? "TUTOR WORKSPACE" : "STUDENT SPACE"}</span>
        <h1>{isTutor ? `Welcome, ${user.name}` : `Welcome, ${user.name}`}</h1>
        <p>
          {isTutor
            ? "Your teaching workspace is ready. Test-series management will appear here soon."
            : "Your learning workspace is ready. Available test series will appear here soon."}
        </p>
        <div className="learner-placeholder">
          <span aria-hidden="true">KL</span>
          <h2>{isTutor ? "Your classes start here" : "Your next test starts here"}</h2>
          <p>There are no {isTutor ? "classes" : "test series"} available yet.</p>
        </div>
        {message && <p className="auth-message" role="alert">{message}</p>}
      </section>
    </main>
  )
}

export default LearnerDashboard
