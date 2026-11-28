import { useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import AuthLayout from "../components/AuthLayout"
import { loginUser } from "../services/authService"

function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const [formData, setFormData] = useState({ email: "", password: "" })
  const [message, setMessage] = useState("")
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  function handleChange(event) {
    setFormData((current) => ({ ...current, [event.target.name]: event.target.value }))
    setMessage("")
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setLoading(true)
    setMessage("")

    try {
      await loginUser(formData)
      const returnPath = location.state?.from
      navigate(typeof returnPath === "string" && returnPath.startsWith("/student/") ? returnPath : "/dashboard", { replace: true })
    } catch (error) {
      setMessage(error.response?.data?.message || "We couldn't sign you in. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout mode="login">
      <h1 className="auth-heading">Welcome Back</h1>
      <p className="auth-description">Login to access your account</p>

      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="auth-field">
          <label htmlFor="login-email">Email</label>
          <div className="auth-input-wrap">
            <input
              autoComplete="email"
              id="login-email"
              name="email"
              type="email"
              placeholder="Enter your email"
              value={formData.email}
              onChange={handleChange}
              required
            />
          </div>
        </div>

        <div className="auth-field">
          <label htmlFor="login-password">Password</label>
          <div className="auth-input-wrap">
            <input
              autoComplete="current-password"
              className="has-toggle"
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              value={formData.password}
              onChange={handleChange}
              required
            />
            <button
              className="auth-password-toggle"
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
        </div>

        {message && <p className="auth-message" role="alert">{message}</p>}

        <button className="auth-button" type="submit" disabled={loading}>
          {loading ? "Signing in..." : "Login"}
        </button>
      </form>

      <p className="auth-switch">
        Don&apos;t have an account? <Link to="/register">Create Account</Link>
      </p>
    </AuthLayout>
  )
}

export default Login
