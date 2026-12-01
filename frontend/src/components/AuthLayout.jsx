import "./AuthLayout.css"

function AuthLayout({ children, mode }) {
  return (
    <main className="auth-page">
      <section className={`auth-shell auth-shell--${mode}`} aria-label="Kiya Learning account">
        <a className="auth-logo" href="/login" aria-label="Kiya Learning home">
          <img src="/kiya-learning-logo.jpg" alt="Kiya Learning — Learn the Progressive Way" />
        </a>
        <div className="auth-content">{children}</div>
        <p className="auth-legal">Learn the Progressive Way</p>
      </section>
    </main>
  )
}

export default AuthLayout
