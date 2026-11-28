import { useState } from "react"
import FormInput from "../../components/FormInput"
import FormSelect from "../../components/FormSelect"

function getCountryId(country) {
  return country?._id || country || ""
}

function GradeForm({ grade, countries, mode, onClose, onSave }) {
  const [values, setValues] = useState({
    country: getCountryId(grade?.country) || countries[0]?._id || "",
    name: grade?.name || "",
    sortOrder: grade?.sortOrder ?? 0,
    status: grade?.status || "active",
  })
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const readOnly = mode === "view"
  const title = mode === "create" ? "Add grade" : mode === "view" ? "Grade details" : "Edit grade"

  function handleChange(event) {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError("")
    setSaving(true)
    try {
      await onSave({ ...values, sortOrder: Number(values.sortOrder) })
    } catch (saveError) {
      setError(saveError.response?.data?.message || "Grade could not be saved. Please try again.")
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
        aria-labelledby="grade-form-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="admin-modal-header">
          <div>
            <span className="admin-eyebrow">ACADEMIC MANAGEMENT</span>
            <h2 id="grade-form-title">{title}</h2>
          </div>
          <button className="admin-icon-button" type="button" aria-label="Close dialog" onClick={onClose}>×</button>
        </header>

        <form className="admin-form" onSubmit={handleSubmit}>
          <div className="admin-form-grid">
            <FormSelect
              id="grade-country"
              name="country"
              label="Country"
              required
              disabled={readOnly || countries.length === 0}
              value={values.country}
              onChange={handleChange}
            >
              {countries.map((country) => (
                <option key={country._id} value={country._id}>
                  {country.name} ({country.countryCode}){country.status === "inactive" ? " — Inactive" : ""}
                </option>
              ))}
            </FormSelect>
            <FormInput
              id="grade-name"
              name="name"
              label="Grade name"
              placeholder="e.g. Grade 1"
              maxLength={80}
              required
              disabled={readOnly}
              value={values.name}
              onChange={handleChange}
            />
            <FormInput
              id="grade-sort-order"
              name="sortOrder"
              label="Grade number / display order"
              type="number"
              min="0"
              step="1"
              disabled={readOnly}
              value={values.sortOrder}
              onChange={handleChange}
            />
            <FormSelect
              id="grade-status"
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

          {countries.length === 0 && (
            <p className="admin-notice admin-notice--error" role="alert">
              Add a country before creating a grade.
            </p>
          )}
          {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}

          <footer className="admin-modal-actions">
            <button className="admin-button admin-button--subtle" type="button" onClick={onClose} disabled={saving}>
              {readOnly ? "Close" : "Cancel"}
            </button>
            {!readOnly && (
              <button
                className="admin-button admin-button--primary"
                type="submit"
                disabled={saving || countries.length === 0}
              >
                {saving ? "Saving..." : mode === "create" ? "Create grade" : "Save changes"}
              </button>
            )}
          </footer>
        </form>
      </section>
    </div>
  )
}

export default GradeForm
