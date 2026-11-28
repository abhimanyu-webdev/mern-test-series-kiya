import { useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import AuthLayout from "../components/AuthLayout"
import { registerUser, sendVerificationOtp } from "../services/authService"

function Register() {
  const navigate = useNavigate()
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    role: "student",
    password: "",
    confirmPassword: "",
    otp: "",
  })
  const [message, setMessage] = useState("")
  const [otpMessage, setOtpMessage] = useState("")
  const [otpMessageType, setOtpMessageType] = useState("")
  const [otpSent, setOtpSent] = useState(false)
  const [resendSeconds, setResendSeconds] = useState(0)
  const [sendingOtp, setSendingOtp] = useState(false)
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  useEffect(() => {
    if (resendSeconds <= 0) return undefined
    const timer = window.setTimeout(() => setResendSeconds((seconds) => seconds - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [resendSeconds])

  function handleChange(event) {
    const { name, value } = event.target
    setFormData((current) => ({
      ...current,
      [name]: value,
      ...(name === "email" ? { otp: "" } : {}),
    }))
    setMessage("")

    if (name === "email") {
      setOtpSent(false)
      setOtpMessage("")
      setOtpMessageType("")
      setResendSeconds(0)
    }
  }

  async function handleSendOtp() {
    const email = formData.email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setOtpMessage("Enter a valid email address first.")
      setOtpMessageType("error")
      return
    }

    setSendingOtp(true)
    setOtpMessage("")
    setOtpMessageType("")
    try {
      const response = await sendVerificationOtp(email)
      setOtpSent(true)
      setResendSeconds(60)
      setOtpMessage(response.data.message)
      setOtpMessageType("success")
    } catch (error) {
      setOtpMessage(error.response?.data?.message || "We couldn't send the code. Please try again.")
      setOtpMessageType("error")
      if (Number.isInteger(error.response?.data?.retryAfter)) {
        setResendSeconds(error.response.data.retryAfter)
      }
    } finally {
      setSendingOtp(false)
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setMessage("")

    if (!otpSent) {
      setMessage("Send the email code first, then enter it to create your account.")
      return
    }

    if (formData.password !== formData.confirmPassword) {
      setMessage("Your passwords don't match. Please check and try again.")
      return
    }

    setLoading(true)
    try {
      await registerUser({
        name: formData.name,
        email: formData.email,
        password: formData.password,
        role: formData.role,
        otp: formData.otp,
      })
      navigate("/dashboard", { replace: true })
    } catch (error) {
      setMessage(error.response?.data?.message || "We couldn't create your account. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout mode="register">
      <h1 className="auth-heading">Create Account</h1>
      <p className="auth-description">Register and start your learning journey</p>

      <form className="auth-form auth-form--register" onSubmit={handleSubmit}>
        <div className="auth-field">
          <label htmlFor="register-name">Full Name</label>
          <div className="auth-input-wrap">
            <input
              autoComplete="name"
              id="register-name"
              name="name"
              type="text"
              placeholder="Enter your full name"
              value={formData.name}
              onChange={handleChange}
              maxLength={80}
              required
            />
          </div>
        </div>

        <div className="auth-field">
          <label htmlFor="register-role">Register as</label>
          <div className="auth-input-wrap">
            <select id="register-role" name="role" value={formData.role} onChange={handleChange}>
              <option value="student">Student</option>
              <option value="tutor">Tutor</option>
            </select>
          </div>
        </div>

        <div className="auth-field">
          <label htmlFor="register-email">Email Address</label>
          <div className="auth-input-wrap email-otp-control">
            <input
              autoComplete="email"
              id="register-email"
              name="email"
              type="email"
              placeholder="you@example.com"
              value={formData.email}
              onChange={handleChange}
              required
            />
            <button
              className="send-otp-button"
              type="button"
              onClick={handleSendOtp}
              disabled={sendingOtp || resendSeconds > 0}
            >
              {sendingOtp ? "Sending..." : resendSeconds > 0 ? `Resend ${resendSeconds}s` : otpSent ? "Resend OTP" : "Send OTP"}
            </button>
          </div>
          <p
            className={`otp-hint${otpMessageType ? ` otp-hint--${otpMessageType}` : ""}`}
            role={otpMessageType === "error" ? "alert" : otpMessageType === "success" ? "status" : undefined}
          >
            {otpMessage || (otpSent ? "Code sent. It expires in 10 minutes." : "We’ll send a 6-digit code to this email.")}
          </p>
        </div>

        <div className="auth-field">
          <label htmlFor="register-otp">Enter OTP</label>
          <div className="auth-input-wrap">
            <input
              autoComplete="one-time-code"
              id="register-otp"
              name="otp"
              type="text"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              placeholder="6-digit code"
              value={formData.otp}
              onChange={handleChange}
              required
            />
          </div>
        </div>

        <div className="auth-field">
          <label htmlFor="register-password">Password</label>
          <div className="auth-input-wrap">
            <input
              autoComplete="new-password"
              className="has-toggle"
              id="register-password"
              name="password"
              type={showPassword ? "text" : "password"}
              placeholder="At least 8 characters"
              value={formData.password}
              onChange={handleChange}
              minLength={8}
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

        <div className="auth-field">
          <label htmlFor="register-confirm-password">Confirm Password</label>
          <div className="auth-input-wrap">
            <input
              autoComplete="new-password"
              id="register-confirm-password"
              name="confirmPassword"
              type="password"
              placeholder="Re-enter your password"
              value={formData.confirmPassword}
              onChange={handleChange}
              minLength={8}
              required
            />
          </div>
        </div>

        {message && <p className="auth-message" role="alert">{message}</p>}

        <button className="auth-button" type="submit" disabled={loading}>
          {loading ? "Creating account..." : "Create Account"}
        </button>
      </form>

      <p className="auth-switch">
        Already have an account? <Link to="/login">Login</Link>
      </p>
    </AuthLayout>
  )
}

export default Register
