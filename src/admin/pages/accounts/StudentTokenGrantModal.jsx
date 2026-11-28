import { useState } from "react"
import { grantAdminStudentTokens } from "../../services/adminApi"

function StudentTokenGrantModal({ student, onClose, onGranted }) {
  const [amount, setAmount] = useState("")
  const [note, setNote] = useState("")
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError("")
    const tokenAmount = Number(amount)
    if (!Number.isSafeInteger(tokenAmount) || tokenAmount < 1) {
      setError("Enter a positive whole number of tokens.")
      return
    }

    setSaving(true)
    try {
      const { data } = await grantAdminStudentTokens(student._id, {
        amount: tokenAmount,
        note: note.trim(),
      })
      onGranted(tokenAmount, data.data.wallet.balance)
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Tokens could not be assigned. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  function handleBackdropClick(event) {
    if (event.target === event.currentTarget && !saving) onClose()
  }

  return (
    <div className="admin-modal-backdrop" onMouseDown={handleBackdropClick}>
      <section
        className="admin-modal admin-student-token-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="student-token-modal-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="admin-modal-header">
          <div>
            <span className="admin-eyebrow">STUDENT WALLET</span>
            <h2 id="student-token-modal-title">Assign tokens</h2>
          </div>
          <button className="admin-icon-button" type="button" aria-label="Close dialog" onClick={onClose} disabled={saving}>×</button>
        </header>
        <form className="admin-form" onSubmit={handleSubmit}>
          <p className="admin-student-token-recipient">
            Add tokens to <strong>{student.name}</strong>'s wallet.
          </p>
          <div className="admin-form-grid admin-student-token-fields">
            <div className="admin-form-field admin-form-field--full">
              <label htmlFor="student-token-amount">Token amount</label>
              <input
                autoFocus
                className="admin-input"
                id="student-token-amount"
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                required
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder="Enter any whole number"
                disabled={saving}
              />
            </div>
            <div className="admin-form-field admin-form-field--full">
              <label htmlFor="student-token-note">Note <span>(optional)</span></label>
              <input
                className="admin-input"
                id="student-token-note"
                type="text"
                maxLength={160}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="For example: Monthly practice credits"
                disabled={saving}
              />
            </div>
          </div>
          {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}
          <footer className="admin-modal-actions">
            <button className="admin-button admin-button--subtle" type="button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="admin-button admin-button--primary" type="submit" disabled={saving || !amount}>
              {saving ? "Assigning…" : "Assign tokens"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  )
}

export default StudentTokenGrantModal
