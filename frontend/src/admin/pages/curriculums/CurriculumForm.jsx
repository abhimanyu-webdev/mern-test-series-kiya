import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import FormInput from "../../components/FormInput"
import FormSelect from "../../components/FormSelect"
import { getGradeOptions } from "../../services/adminApi"

function getId(value) {
  return value?._id || value || ""
}

function CurriculumForm({ curriculum, countries, mode, onClose, onSave }) {
  const initialGrade = curriculum?.grade
  const initialCountry = getId(initialGrade?.country) || countries[0]?._id || ""
  const [values, setValues] = useState({
    country: initialCountry,
    grade: getId(initialGrade),
    name: curriculum?.name || "",
    sortOrder: curriculum?.sortOrder ?? 0,
    status: curriculum?.status || "active",
  })
  const [grades, setGrades] = useState([])
  const [gradesLoading, setGradesLoading] = useState(Boolean(initialCountry))
  const [gradeError, setGradeError] = useState("")
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const readOnly = mode === "view"
  const title = mode === "create" ? "Add curriculum" : mode === "view" ? "Curriculum details" : "Edit curriculum"

  useEffect(() => {
    if (!values.country) return undefined
    let active = true
    getGradeOptions(values.country)
      .then(({ data }) => {
        if (active) setGrades(data.data.grades)
      })
      .catch((requestError) => {
        if (active) setGradeError(requestError.response?.data?.message || "Grades for this country could not be loaded.")
      })
      .finally(() => {
        if (active) setGradesLoading(false)
      })

    return () => {
      active = false
    }
  }, [values.country])

  function handleCountryChange(event) {
    const country = event.target.value
    setValues((current) => ({ ...current, country, grade: "" }))
    setGrades([])
    setGradesLoading(Boolean(country))
    setGradeError("")
  }

  function handleChange(event) {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError("")
    setSaving(true)
    try {
      await onSave({
        grade: values.grade,
        name: values.name,
        sortOrder: Number(values.sortOrder),
        status: values.status,
      })
    } catch (saveError) {
      setError(saveError.response?.data?.message || "Curriculum could not be saved. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  const noGrades = Boolean(values.country) && !gradesLoading && !gradeError && grades.length === 0

  return (
    <div className="admin-modal-backdrop" onMouseDown={onClose}>
      <section
        className="admin-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="curriculum-form-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="admin-modal-header">
          <div>
            <span className="admin-eyebrow">ACADEMIC MANAGEMENT</span>
            <h2 id="curriculum-form-title">{title}</h2>
          </div>
          <button className="admin-icon-button" type="button" aria-label="Close dialog" onClick={onClose}>×</button>
        </header>

        <form className="admin-form" onSubmit={handleSubmit}>
          <div className="admin-form-grid">
            <FormSelect
              id="curriculum-country"
              name="country"
              label="Country"
              required
              disabled={readOnly || countries.length === 0}
              value={values.country}
              onChange={handleCountryChange}
            >
              <option value="">Select a country</option>
              {countries.map((country) => (
                <option key={country._id} value={country._id}>
                  {country.name} ({country.countryCode}){country.status === "inactive" ? " — Inactive" : ""}
                </option>
              ))}
            </FormSelect>
            <FormSelect
              id="curriculum-grade"
              name="grade"
              label="Grade"
              required
              disabled={readOnly || !values.country || gradesLoading || Boolean(gradeError) || grades.length === 0}
              value={values.grade}
              onChange={handleChange}
            >
              <option value="">
                {gradesLoading ? "Loading grades..." : grades.length ? "Select a grade" : "No grades available"}
              </option>
              {grades.map((grade) => (
                <option key={grade._id} value={grade._id}>
                  {grade.name}{grade.status === "inactive" ? " — Inactive" : ""}
                </option>
              ))}
            </FormSelect>
            <FormInput
              id="curriculum-name"
              name="name"
              label="Curriculum name"
              placeholder="e.g. CBSE"
              maxLength={100}
              required
              disabled={readOnly}
              value={values.name}
              onChange={handleChange}
            />
            <FormInput
              id="curriculum-sort-order"
              name="sortOrder"
              label="Display order"
              type="number"
              min="0"
              step="1"
              disabled={readOnly}
              value={values.sortOrder}
              onChange={handleChange}
            />
            <FormSelect
              id="curriculum-status"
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
              Add a country before creating a curriculum.
            </p>
          )}
          {gradeError && <p className="admin-notice admin-notice--error" role="alert">{gradeError}</p>}
          {noGrades && (
            <p className="admin-notice admin-notice--error" role="alert">
              Add a grade under this country before creating a curriculum.{" "}
              <Link to="/admin/grades" onClick={onClose}>Manage grades</Link>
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
                disabled={saving || countries.length === 0 || !values.grade || gradesLoading || Boolean(gradeError)}
              >
                {saving ? "Saving..." : mode === "create" ? "Create curriculum" : "Save changes"}
              </button>
            )}
          </footer>
        </form>
      </section>
    </div>
  )
}

export default CurriculumForm
