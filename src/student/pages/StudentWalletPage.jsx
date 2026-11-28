import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { getStudentWallet } from "../studentApi"

function formatDate(value) {
  if (!value) return "—"
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value))
}

function StudentWalletPage() {
  const [wallet, setWallet] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    let active = true
    getStudentWallet()
      .then(({ data }) => {
        if (active) setWallet(data.data.wallet)
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || "Wallet information could not be loaded.")
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <main className="student-content">
      <section className="student-welcome student-welcome--compact">
        <div>
          <span className="student-eyebrow">ACCOUNT</span>
          <h1>Wallet & credits</h1>
          <p>Each test uses tokens equal to its number of questions. Tokens are charged when a new attempt starts.</p>
        </div>
      </section>
      {error && <p className="student-notice student-notice--error" role="alert">{error}</p>}
      {loading ? (
        <p className="student-loading-inline">Loading your wallet…</p>
      ) : wallet ? (
        <>
          <section className="student-wallet-summary" aria-label="Token balance">
            <article className="student-wallet-balance">
              <span>AVAILABLE TOKENS</span>
              <strong>{wallet.balance}</strong>
              <small>Tokens are granted by your administrator.</small>
            </article>
            <article><span>Total granted</span><strong>{wallet.totalGranted}</strong></article>
            <article><span>Total used</span><strong>{wallet.totalUsed}</strong></article>
          </section>

          <section className="student-section student-wallet-section">
            <div className="student-section-heading">
              <div><span className="student-eyebrow">ADMIN ASSIGNMENTS</span><h2>Assigned tests</h2><p>Complete pending assigned tests before you can start other tests.</p></div>
              <Link className="student-section-view-all" to="/student/library">Test library <span aria-hidden="true">→</span></Link>
            </div>
            {wallet.assignments.length ? (
              <div className="student-wallet-assignment-list">
                {wallet.assignments.map((assignment) => (
                  <article key={assignment.id}>
                    <span>
                      <strong>{assignment.testSeries?.title || "Unavailable test"}</strong>
                      <small>{assignment.testSeries?.tokenCost ?? 0} tokens · Assigned {formatDate(assignment.assignedAt)}</small>
                    </span>
                    <span className={`student-wallet-status student-wallet-status--${assignment.status}`}>{assignment.status}</span>
                    {assignment.status === "assigned" && (
                      <Link
                        className="student-button student-button--primary"
                        to={assignment.attemptStatus === "in_progress" && assignment.attemptId
                          ? `/student/attempts/${assignment.attemptId}`
                          : `/student/tests/${assignment.testSeries?.id}`}
                      >
                        {assignment.attemptStatus === "in_progress" ? "Resume test" : "Open test"}
                      </Link>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <div className="student-empty-compact"><p>You have no assigned tests right now.</p></div>
            )}
          </section>

          <section className="student-section student-wallet-section">
            <div className="student-section-heading">
              <div><span className="student-eyebrow">WALLET ACTIVITY</span><h2>Recent transactions</h2><p>Your latest token grants and test charges.</p></div>
            </div>
            {wallet.transactions.length ? (
              <div className="student-wallet-transaction-list">
                {wallet.transactions.map((transaction) => (
                  <article key={transaction.id}>
                    <span className={`student-wallet-transaction-icon student-wallet-transaction-icon--${transaction.type}`} aria-hidden="true">
                      {transaction.type === "grant" ? "+" : "−"}
                    </span>
                    <span>
                      <strong>{transaction.type === "grant" ? transaction.note || "Tokens granted" : transaction.testSeriesTitle || "Test attempt"}</strong>
                      <small>{formatDate(transaction.createdAt)}</small>
                    </span>
                    <strong className={`student-wallet-transaction-amount student-wallet-transaction-amount--${transaction.type}`}>
                      {transaction.type === "grant" ? "+" : "−"}{transaction.amount}
                    </strong>
                  </article>
                ))}
              </div>
            ) : (
              <div className="student-wallet-empty">
                <span className="student-wallet-empty-icon" aria-hidden="true">◇</span>
                <h2>No transactions yet</h2>
                <p>Token grants and test charges will appear here.</p>
              </div>
            )}
          </section>
        </>
      ) : (
        <div className="student-wallet-empty">
          <span className="student-wallet-empty-icon" aria-hidden="true">◇</span>
          <h2>Wallet could not be loaded</h2>
          <p>Refresh the page or contact your administrator if this continues.</p>
        </div>
      )}
    </main>
  )
}

export default StudentWalletPage
