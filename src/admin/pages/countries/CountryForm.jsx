import { useState } from "react"
import FormInput from "../../components/FormInput"
import FormSelect from "../../components/FormSelect"

const emptyCountry = {
  name: "",
  countryCode: "",
  status: "active",
}

function CountryForm({ country, mode, onClose, onSave }) {
  const [values, setValues] = useState({
    ...emptyCountry,
    name: country?.name || "",
    countryCode: country?.countryCode || "",
    status: country?.status || "active",
  })
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const readOnly = mode === "view"
  const title = mode === "create" ? "Add country" : mode === "view" ? "Country details" : "Edit country"

  function handleChange(event) {
    const { name, value } = event.target
    setValues((current) => ({
      ...current,
      [name]: name === "countryCode" ? value.toUpperCase() : value,
    }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError("")
    setSaving(true)
    try {
      await onSave(values)
    } catch (saveError) {
      setError(saveError.response?.data?.message || "Country could not be saved. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="admin-modal-backdrop" onMouseDown={onClose}>
      <section
        className="admin-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="country-form-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="admin-modal-header">
          <div>
            <span className="admin-eyebrow">ACADEMIC MANAGEMENT</span>
            <h2 id="country-form-title">{title}</h2>
          </div>
          <button className="admin-icon-button" type="button" aria-label="Close dialog" onClick={onClose}>×</button>
        </header>

        <form className="admin-form" onSubmit={handleSubmit}>
          <div className="admin-form-grid">
            <FormInput
              id="country-name"
              name="name"
              label="Country name"
              placeholder="e.g. India"
              maxLength={100}
              required
              disabled={readOnly}
              value={values.name}
              onChange={handleChange}
            />
            <FormInput
              id="country-code"
              name="countryCode"
              label="Country code"
              placeholder="e.g. IN"
              maxLength={2}
              minLength={2}
              pattern="[A-Za-z]{2}"
              required
              disabled={readOnly}
              value={values.countryCode}
              onChange={handleChange}
            />
            <FormSelect
              id="country-status"
              name="status"
              label="Status"
              disabled={readOnly}
              value={values.status}
              onChange={handleChange}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </FormSelect>
          </div>

          {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}

          <footer className="admin-modal-actions">
            <button className="admin-button admin-button--subtle" type="button" onClick={onClose} disabled={saving}>
              {readOnly ? "Close" : "Cancel"}
            </button>
            {!readOnly && (
              <button className="admin-button admin-button--primary" type="submit" disabled={saving}>
                {saving ? "Saving..." : mode === "create" ? "Create country" : "Save changes"}
              </button>
            )}
          </footer>
        </form>
      </section>
    </div>
  )
}

export default CountryForm
