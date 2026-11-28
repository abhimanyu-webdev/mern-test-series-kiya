import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import FormInput from "../../components/FormInput"
import FormSelect from "../../components/FormSelect"
import { getCurriculumOptions, getGradeOptions } from "../../services/adminApi"

function getId(value) {
  return value?._id || value || ""
}

function SubjectForm({ subject, countries, mode, onClose, onSave }) {
  const initialCurriculum = subject?.curriculum
  const initialGrade = initialCurriculum?.grade
  const initialCountry = getId(initialGrade?.country) || countries[0]?._id || ""
  const initialGradeId = getId(initialGrade)
  const [values, setValues] = useState({
    country: initialCountry,
    grade: initialGradeId,
    curriculum: getId(initialCurriculum),
    name: subject?.name || "",
    sortOrder: subject?.sortOrder ?? 0,
    status: subject?.status || "active",
  })
  const [grades, setGrades] = useState([])
  const [curriculums, setCurriculums] = useState([])
  const [gradesLoading, setGradesLoading] = useState(Boolean(initialCountry))
  const [curriculumsLoading, setCurriculumsLoading] = useState(Boolean(initialGradeId))
  const [gradeError, setGradeError] = useState("")
  const [curriculumError, setCurriculumError] = useState("")
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const readOnly = mode === "view"
  const title = mode === "create" ? "Add subject" : mode === "view" ? "Subject details" : "Edit subject"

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

  useEffect(() => {
    if (!values.grade) return undefined
    let active = true
    getCurriculumOptions(values.grade)
      .then(({ data }) => {
        if (active) setCurriculums(data.data.curriculums)
      })
      .catch((requestError) => {
        if (active) setCurriculumError(requestError.response?.data?.message || "Curriculums for this grade could not be loaded.")
      })
      .finally(() => {
        if (active) setCurriculumsLoading(false)
      })

    return () => {
      active = false
    }
  }, [values.grade])

  function handleCountryChange(event) {
    const country = event.target.value
    setValues((current) => ({ ...current, country, grade: "", curriculum: "" }))
    setGrades([])
    setCurriculums([])
    setGradesLoading(Boolean(country))
    setCurriculumsLoading(false)
    setGradeError("")
    setCurriculumError("")
  }

  function handleGradeChange(event) {
    const grade = event.target.value
    setValues((current) => ({ ...current, grade, curriculum: "" }))
    setCurriculums([])
    setCurriculumsLoading(Boolean(grade))
    setCurriculumError("")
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
        curriculum: values.curriculum,
        name: values.name,
        sortOrder: Number(values.sortOrder),
        status: values.status,
      })
    } catch (saveError) {
      setError(saveError.response?.data?.message || "Subject could not be saved. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  const noGrades = Boolean(values.country) && !gradesLoading && !gradeError && grades.length === 0
  const noCurriculums = Boolean(values.grade) && !curriculumsLoading && !curriculumError && curriculums.length === 0

  return (
    <div className="admin-modal-backdrop" onMouseDown={onClose}>
      <section
        className="admin-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="subject-form-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="admin-modal-header">
          <div>
            <span className="admin-eyebrow">ACADEMIC MANAGEMENT</span>
            <h2 id="subject-form-title">{title}</h2>
          </div>
          <button className="admin-icon-button" type="button" aria-label="Close dialog" onClick={onClose}>×</button>
        </header>

        <form className="admin-form" onSubmit={handleSubmit}>
          <div className="admin-form-grid">
            <FormSelect
              id="subject-country"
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
              id="subject-grade"
              name="grade"
              label="Grade"
              required
              disabled={readOnly || !values.country || gradesLoading || Boolean(gradeError) || grades.length === 0}
              value={values.grade}
              onChange={handleGradeChange}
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
            <FormSelect
              id="subject-curriculum"
              name="curriculum"
              label="Curriculum"
              required
              disabled={
                readOnly
                || !values.grade
                || curriculumsLoading
                || Boolean(curriculumError)
                || curriculums.length === 0
              }
              value={values.curriculum}
              onChange={handleChange}
            >
              <option value="">
                {curriculumsLoading ? "Loading curriculums..." : curriculums.length ? "Select a curriculum" : "No curriculums available"}
              </option>
              {curriculums.map((curriculum) => (
                <option key={curriculum._id} value={curriculum._id}>
                  {curriculum.name}{curriculum.status === "inactive" ? " — Inactive" : ""}
                </option>
              ))}
            </FormSelect>
            <FormInput
              id="subject-name"
              name="name"
              label="Subject name"
              placeholder="e.g. Mathematics"
              maxLength={100}
              required
              disabled={readOnly}
              value={values.name}
              onChange={handleChange}
            />
            <FormInput
              id="subject-sort-order"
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
              id="subject-status"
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
              Add a country before creating a subject.
            </p>
          )}
          {gradeError && <p className="admin-notice admin-notice--error" role="alert">{gradeError}</p>}
          {noGrades && (
            <p className="admin-notice admin-notice--error" role="alert">
              Add a grade under this country before creating a subject.{" "}
              <Link to="/admin/grades" onClick={onClose}>Manage grades</Link>
            </p>
          )}
          {curriculumError && <p className="admin-notice admin-notice--error" role="alert">{curriculumError}</p>}
          {noCurriculums && (
            <p className="admin-notice admin-notice--error" role="alert">
              Add a curriculum under this grade before creating a subject.{" "}
              <Link to="/admin/curriculums" onClick={onClose}>Manage curriculums</Link>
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
                disabled={
                  saving
                  || countries.length === 0
                  || !values.curriculum
                  || gradesLoading
                  || curriculumsLoading
                  || Boolean(gradeError)
                  || Boolean(curriculumError)
                }
              >
                {saving ? "Saving..." : mode === "create" ? "Create subject" : "Save changes"}
              </button>
            )}
          </footer>
        </form>
      </section>
    </div>
  )
}

export default SubjectForm
