import { useState } from "react"
import { Link } from "react-router-dom"
import FormInput from "../../components/FormInput"
import FormSelect from "../../components/FormSelect"
import useAdminHierarchyOptions from "../../hooks/useAdminHierarchyOptions"

function getId(value) {
  return value?._id || value || ""
}

function TopicForm({ topic, countries, mode, onClose, onSave }) {
  const initialSubject = topic?.subject
  const initialCurriculum = initialSubject?.curriculum
  const initialGrade = initialCurriculum?.grade
  const [values, setValues] = useState({
    country: getId(initialGrade?.country) || countries[0]?._id || "",
    grade: getId(initialGrade),
    curriculum: getId(initialCurriculum),
    subject: getId(initialSubject),
    parentTopic: getId(topic?.parentTopic),
    name: topic?.name || "",
    code: topic?.code || "",
    sortOrder: topic?.sortOrder ?? 0,
    difficulty: topic?.difficulty || "medium",
    status: topic?.status || "active",
  })
  const options = useAdminHierarchyOptions(values)
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const readOnly = mode === "view"
  const title = mode === "create" ? "Add test topic" : mode === "view" ? "Test topic details" : "Edit test topic"
  const parentOptions = options.topics.filter((item) => item._id !== topic?._id)

  function handleChange(event) {
    const { name, value } = event.target
    const clears = {
      country: { grade: "", curriculum: "", subject: "", parentTopic: "" },
      grade: { curriculum: "", subject: "", parentTopic: "" },
      curriculum: { subject: "", parentTopic: "" },
      subject: { parentTopic: "" },
    }
    setValues((current) => ({ ...current, [name]: value, ...clears[name] }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError("")
    setSaving(true)
    try {
      await onSave({
        subject: values.subject,
        parentTopic: values.parentTopic || null,
        name: values.name,
        code: values.code,
        sortOrder: Number(values.sortOrder),
        difficulty: values.difficulty,
        status: values.status,
      })
    } catch (saveError) {
      setError(saveError.response?.data?.message || "Test topic could not be saved.")
    } finally {
      setSaving(false)
    }
  }

  const noGrades = Boolean(values.country) && !options.gradesLoading && !options.gradeError && !options.grades.length
  const noCurriculums = Boolean(values.grade) && !options.curriculumsLoading
    && !options.curriculumError && !options.curriculums.length
  const noSubjects = Boolean(values.curriculum) && !options.subjectsLoading
    && !options.subjectError && !options.subjects.length

  return (
    <div className="admin-modal-backdrop" onMouseDown={onClose}>
      <section
        className="admin-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="topic-form-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="admin-modal-header">
          <div>
            <span className="admin-eyebrow">ACADEMIC MANAGEMENT</span>
            <h2 id="topic-form-title">{title}</h2>
          </div>
          <button className="admin-icon-button" type="button" aria-label="Close dialog" onClick={onClose}>×</button>
        </header>

        <form className="admin-form" onSubmit={handleSubmit}>
          <div className="admin-form-grid">
            <FormSelect id="topic-country" name="country" label="Country" required disabled={readOnly || options.countriesLoading} value={values.country} onChange={handleChange}>
              <option value="">Select a country</option>
              {options.countries.map((country) => <option key={country._id} value={country._id}>{country.name} ({country.countryCode})</option>)}
            </FormSelect>
            <FormSelect id="topic-grade" name="grade" label="Grade" required disabled={readOnly || !values.country || options.gradesLoading || Boolean(options.gradeError)} value={values.grade} onChange={handleChange}>
              <option value="">{options.gradesLoading ? "Loading grades..." : "Select a grade"}</option>
              {options.grades.map((grade) => <option key={grade._id} value={grade._id}>{grade.name}</option>)}
            </FormSelect>
            <FormSelect id="topic-curriculum" name="curriculum" label="Curriculum" required disabled={readOnly || !values.grade || options.curriculumsLoading || Boolean(options.curriculumError)} value={values.curriculum} onChange={handleChange}>
              <option value="">{options.curriculumsLoading ? "Loading curriculums..." : "Select a curriculum"}</option>
              {options.curriculums.map((curriculum) => <option key={curriculum._id} value={curriculum._id}>{curriculum.name}</option>)}
            </FormSelect>
            <FormSelect id="topic-subject" name="subject" label="Subject" required disabled={readOnly || !values.curriculum || options.subjectsLoading || Boolean(options.subjectError)} value={values.subject} onChange={handleChange}>
              <option value="">{options.subjectsLoading ? "Loading subjects..." : "Select a subject"}</option>
              {options.subjects.map((subject) => <option key={subject._id} value={subject._id}>{subject.name}</option>)}
            </FormSelect>
            <FormSelect id="topic-parent" name="parentTopic" label="Parent topic (optional)" disabled={readOnly || !values.subject || options.topicsLoading || Boolean(options.topicError)} value={values.parentTopic} onChange={handleChange}>
              <option value="">Top-level topic</option>
              {parentOptions.map((item) => <option key={item._id} value={item._id}>{item.code} — {item.name}</option>)}
            </FormSelect>
            <FormInput id="topic-name" name="name" label="Topic name" placeholder="e.g. Fractions" maxLength={120} required disabled={readOnly} value={values.name} onChange={handleChange} />
            <FormInput id="topic-code" name="code" label="Topic code" placeholder="e.g. MATH-FRAC" maxLength={32} pattern="[A-Za-z0-9](?:[A-Za-z0-9_]|-)*" required disabled={readOnly} value={values.code} onChange={handleChange} />
            <FormInput id="topic-sort-order" name="sortOrder" label="Display order" type="number" min="0" step="1" disabled={readOnly} value={values.sortOrder} onChange={handleChange} />
            <FormSelect id="topic-difficulty" name="difficulty" label="Difficulty" disabled={readOnly} value={values.difficulty} onChange={handleChange}>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </FormSelect>
            <FormSelect id="topic-status" name="status" label="Status" disabled={readOnly} value={values.status} onChange={handleChange}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </FormSelect>
          </div>

          {options.countryError && <p className="admin-notice admin-notice--error" role="alert">{options.countryError}</p>}
          {options.gradeError && <p className="admin-notice admin-notice--error" role="alert">{options.gradeError}</p>}
          {noGrades && <p className="admin-notice admin-notice--error" role="alert">Add a grade before creating a topic. <Link to="/admin/grades" onClick={onClose}>Manage grades</Link></p>}
          {options.curriculumError && <p className="admin-notice admin-notice--error" role="alert">{options.curriculumError}</p>}
          {noCurriculums && <p className="admin-notice admin-notice--error" role="alert">Add a curriculum before creating a topic. <Link to="/admin/curriculums" onClick={onClose}>Manage curriculums</Link></p>}
          {options.subjectError && <p className="admin-notice admin-notice--error" role="alert">{options.subjectError}</p>}
          {noSubjects && <p className="admin-notice admin-notice--error" role="alert">Add a subject before creating a topic. <Link to="/admin/subjects" onClick={onClose}>Manage subjects</Link></p>}
          {options.topicError && <p className="admin-notice admin-notice--error" role="alert">{options.topicError}</p>}
          {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}

          <footer className="admin-modal-actions">
            <button className="admin-button admin-button--subtle" type="button" onClick={onClose} disabled={saving}>{readOnly ? "Close" : "Cancel"}</button>
            {!readOnly && (
              <button
                className="admin-button admin-button--primary"
                type="submit"
                disabled={
                  saving
                  || !values.subject
                  || options.gradesLoading
                  || options.curriculumsLoading
                  || options.subjectsLoading
                  || Boolean(options.gradeError)
                  || Boolean(options.curriculumError)
                  || Boolean(options.subjectError)
                }
              >
                {saving ? "Saving..." : mode === "create" ? "Create topic" : "Save changes"}
              </button>
            )}
          </footer>
        </form>
      </section>
    </div>
  )
}

export default TopicForm
