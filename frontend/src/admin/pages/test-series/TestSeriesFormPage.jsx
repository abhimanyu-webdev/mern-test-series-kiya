import { useEffect, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import FormInput from "../../components/FormInput"
import FormSelect from "../../components/FormSelect"
import PageHeader from "../../components/PageHeader"
import useAdminHierarchyOptions from "../../hooks/useAdminHierarchyOptions"
import { createTestSeries, getTestSeriesById, getTestSeriesSetNumberPreview, updateTestSeries } from "../../services/adminApi"

function getId(value) {
  return value?._id || value || ""
}

function toLocalDateTime(value) {
  if (!value) return ""
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

const initialValues = {
  country: "",
  grade: "",
  curriculum: "",
  subject: "",
  topic: "",
  title: "",
  code: "",
  instructions: "",
  testType: "practice_test",
  difficulty: "medium",
  difficultyLevel: "",
  totalQuestions: "",
  totalMarks: "1",
  passingMarks: "0",
  durationMinutes: "30",
  negativeMarkingEnabled: false,
  negativeMarks: "0",
  startDate: "",
  endDate: "",
  randomizeQuestions: false,
  showResultsImmediately: true,
  status: "draft",
}

function TestSeriesFormPage({ mode }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const [values, setValues] = useState(initialValues)
  const [recordLoading, setRecordLoading] = useState(mode !== "create")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [setNumberPreview, setSetNumberPreview] = useState(null)
  const [previewError, setPreviewError] = useState("")
  const readOnly = mode === "view"
  const options = useAdminHierarchyOptions(values)

  useEffect(() => {
    let active = true
    if (mode !== "create" || !values.topic || !values.difficultyLevel) {
      return () => { active = false }
    }

    getTestSeriesSetNumberPreview(values.topic, values.difficultyLevel)
      .then(({ data }) => {
        if (active) setSetNumberPreview(data.data.setNumber)
      })
      .catch((requestError) => {
        if (active) setPreviewError(requestError.response?.data?.message || "Set number preview could not be loaded.")
      })
    return () => { active = false }
  }, [mode, values.topic, values.difficultyLevel])

  useEffect(() => {
    let active = true
    if (mode === "create") return () => { active = false }

    getTestSeriesById(id)
      .then(({ data }) => {
        if (!active) return
        const record = data.data.testSeries
        const topic = record.topic
        const subject = topic?.subject
        const curriculum = subject?.curriculum
        const grade = curriculum?.grade
        setValues({
          ...initialValues,
          country: getId(grade?.country),
          grade: getId(grade),
          curriculum: getId(curriculum),
          subject: getId(subject),
          topic: getId(topic),
          title: record.title,
          code: record.code,
          instructions: record.instructions || "",
          testType: record.testType,
          difficulty: record.difficulty,
          difficultyLevel: record.difficultyLevel || "",
          setNumberPreview: record.setNumber || null,
          totalQuestions: String(record.totalQuestions),
          totalMarks: String(record.totalMarks),
          passingMarks: String(record.passingMarks),
          durationMinutes: String(record.durationMinutes),
          negativeMarkingEnabled: record.negativeMarkingEnabled,
          negativeMarks: String(record.negativeMarks),
          startDate: toLocalDateTime(record.startDate),
          endDate: toLocalDateTime(record.endDate),
          randomizeQuestions: record.randomizeQuestions,
          showResultsImmediately: record.showResultsImmediately,
          status: record.status,
        })
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || "Test series could not be loaded.")
      })
      .finally(() => {
        if (active) setRecordLoading(false)
      })

    return () => {
      active = false
    }
  }, [id, mode])

  function handleChange(event) {
    const { name, value, type, checked } = event.target
    const clears = {
      country: { grade: "", curriculum: "", subject: "", topic: "" },
      grade: { curriculum: "", subject: "", topic: "" },
      curriculum: { subject: "", topic: "" },
      subject: { topic: "" },
    }
    const levelQuestionCounts = { Beginner: "10", Intermediate: "20", Advance: "30" }
    if (mode === "create" && ["country", "grade", "curriculum", "subject", "topic", "difficultyLevel"].includes(name)) {
      setSetNumberPreview(null)
      setPreviewError("")
    }
    setValues((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
      ...(name === "difficultyLevel" ? { totalQuestions: levelQuestionCounts[value] || "" } : {}),
      ...clears[name],
    }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError("")
    setSaving(true)
    const payload = {
      topic: values.topic,
      title: values.title,
      code: values.code,
      instructions: values.instructions,
      testType: values.testType,
      difficulty: values.difficulty,
      totalQuestions: Number(values.totalQuestions),
      totalMarks: Number(values.totalMarks),
      passingMarks: Number(values.passingMarks),
      durationMinutes: Number(values.durationMinutes),
      negativeMarkingEnabled: values.negativeMarkingEnabled,
      negativeMarks: values.negativeMarkingEnabled ? Number(values.negativeMarks) : 0,
      startDate: values.startDate ? new Date(values.startDate).toISOString() : null,
      endDate: values.endDate ? new Date(values.endDate).toISOString() : null,
      randomizeQuestions: values.randomizeQuestions,
      showResultsImmediately: values.showResultsImmediately,
      status: values.status,
      ...(values.difficultyLevel ? { difficultyLevel: values.difficultyLevel } : {}),
    }
    try {
      if (mode === "create") await createTestSeries(payload)
      else await updateTestSeries(id, payload)
      navigate("/admin/test-series", {
        state: { notice: mode === "create" ? "Test series created successfully." : "Test series updated successfully." },
      })
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Test series could not be saved.")
    } finally {
      setSaving(false)
    }
  }

  const noGrades = Boolean(values.country) && !options.gradesLoading && !options.gradeError && !options.grades.length
  const noCurriculums = Boolean(values.grade) && !options.curriculumsLoading
    && !options.curriculumError && !options.curriculums.length
  const noSubjects = Boolean(values.curriculum) && !options.subjectsLoading
    && !options.subjectError && !options.subjects.length
  const noTopics = Boolean(values.subject) && !options.topicsLoading && !options.topicError && !options.topics.length

  if (recordLoading) {
    return <p className="admin-notice" role="status">Loading test series...</p>
  }

  return (
    <>
      <PageHeader
        title={mode === "create" ? "Add test series" : mode === "view" ? "Test series details" : "Edit test series"}
        description="Build a test series under the selected subject topic."
        current="Test Series"
        action={<Link className="admin-button admin-button--subtle" to="/admin/test-series">Back to test series</Link>}
      />
      {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}
      <section className="admin-panel">
        <form className="admin-form" onSubmit={handleSubmit}>
          <div className="admin-panel-heading">
            <div><h2>Academic hierarchy</h2><p>Each selection loads children belonging to its parent.</p></div>
          </div>
          <div className="admin-form-grid admin-form-grid--padded">
            <FormSelect id="series-country" name="country" label="Country" required disabled={readOnly || options.countriesLoading} value={values.country} onChange={handleChange}>
              <option value="">Select a country</option>
              {options.countries.map((item) => <option key={item._id} value={item._id}>{item.name} ({item.countryCode})</option>)}
            </FormSelect>
            <FormSelect id="series-grade" name="grade" label="Grade" required disabled={readOnly || !values.country || options.gradesLoading || Boolean(options.gradeError)} value={values.grade} onChange={handleChange}>
              <option value="">{options.gradesLoading ? "Loading grades..." : "Select a grade"}</option>
              {options.grades.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
            </FormSelect>
            <FormSelect id="series-curriculum" name="curriculum" label="Curriculum" required disabled={readOnly || !values.grade || options.curriculumsLoading || Boolean(options.curriculumError)} value={values.curriculum} onChange={handleChange}>
              <option value="">{options.curriculumsLoading ? "Loading curriculums..." : "Select a curriculum"}</option>
              {options.curriculums.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
            </FormSelect>
            <FormSelect id="series-subject" name="subject" label="Subject" required disabled={readOnly || !values.curriculum || options.subjectsLoading || Boolean(options.subjectError)} value={values.subject} onChange={handleChange}>
              <option value="">{options.subjectsLoading ? "Loading subjects..." : "Select a subject"}</option>
              {options.subjects.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
            </FormSelect>
            <FormSelect id="series-topic" name="topic" label="Test topic" required disabled={readOnly || !values.subject || options.topicsLoading || Boolean(options.topicError)} value={values.topic} onChange={handleChange}>
              <option value="">{options.topicsLoading ? "Loading topics..." : "Select a topic"}</option>
              {options.topics.map((item) => <option key={item._id} value={item._id}>{item.code} — {item.name}</option>)}
            </FormSelect>
          </div>
          <div className="admin-panel-heading">
            <div><h2>Test details</h2><p>Configure scoring, availability, and result behavior.</p></div>
          </div>
          <div className="admin-form-grid admin-form-grid--padded">
            <FormInput id="series-title" name="title" label="Test series title" required maxLength={160} disabled={readOnly} value={values.title} onChange={handleChange} />
            <FormInput id="series-code" name="code" label="Test series code" required maxLength={40} pattern="[A-Za-z0-9](?:[A-Za-z0-9_]|-)*" disabled={readOnly} value={values.code} onChange={handleChange} />
            <FormSelect id="series-type" name="testType" label="Test type" disabled={readOnly} value={values.testType} onChange={handleChange}>
              <option value="practice_test">Practice test</option><option value="mock_test">Mock test</option><option value="assessment">Assessment</option><option value="exam">Exam</option>
            </FormSelect>
            <FormSelect id="series-difficulty" name="difficulty" label="Difficulty" disabled={readOnly} value={values.difficulty} onChange={handleChange}>
              <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
            </FormSelect>
            <FormSelect id="series-level" name="difficultyLevel" label="Difficulty level" required={mode === "create"} disabled={readOnly || mode !== "create"} value={values.difficultyLevel} onChange={handleChange}>
              <option value="">Select a level</option>
              <option value="Beginner">Beginner (10 questions)</option>
              <option value="Intermediate">Intermediate (20 questions)</option>
              <option value="Advance">Advance (30 questions)</option>
            </FormSelect>
            <div className="admin-form-field">
              <label htmlFor="series-total-questions">Total questions</label>
              <input id="series-total-questions" className="admin-input" type="number" readOnly value={values.totalQuestions} placeholder="Select a level" />
            </div>
            <div className="admin-form-field">
              <label>Set number</label>
              <output className="admin-input" aria-live="polite">
                {mode === "create"
                  ? setNumberPreview
                    ? `Set ${setNumberPreview}`
                    : previewError
                      ? "Preview unavailable"
                      : values.topic && values.difficultyLevel
                        ? "Loading preview..."
                        : "Select topic and level"
                  : values.setNumberPreview ? `Set ${values.setNumberPreview}` : "Legacy series"}
              </output>
              {mode === "create" && <small className="admin-form-help">Preview only; the server assigns the final number when saved.</small>}
              {previewError && <small className="admin-form-error" role="alert">{previewError}</small>}
            </div>
            <FormInput id="series-total-marks" name="totalMarks" label="Total marks" type="number" min="0.01" step="0.01" required disabled={readOnly} value={values.totalMarks} onChange={handleChange} />
            <FormInput id="series-passing-marks" name="passingMarks" label="Passing marks" type="number" min="0" step="0.01" required disabled={readOnly} value={values.passingMarks} onChange={handleChange} />
            <FormInput id="series-duration" name="durationMinutes" label="Duration (minutes)" type="number" min="1" step="1" required disabled={readOnly} value={values.durationMinutes} onChange={handleChange} />
            <FormInput id="series-start-date" name="startDate" label="Start date (optional)" type="datetime-local" disabled={readOnly} value={values.startDate} onChange={handleChange} />
            <FormInput id="series-end-date" name="endDate" label="End date (optional)" type="datetime-local" disabled={readOnly} value={values.endDate} onChange={handleChange} />
            <FormSelect id="series-status" name="status" label="Status" disabled={readOnly} value={values.status} onChange={handleChange}>
              <option value="draft">Draft</option>
              <option value="published" disabled={mode === "create"}>
                {mode === "create" ? "Active (after adding questions)" : "Active"}
              </option>
              <option value="inactive">Inactive</option>
            </FormSelect>
            <div className="admin-form-field admin-form-field--full">
              <label htmlFor="series-instructions">Instructions</label>
              <textarea id="series-instructions" name="instructions" className="admin-input admin-textarea" rows={4} maxLength={5000} disabled={readOnly} value={values.instructions} onChange={handleChange} />
            </div>
          </div>
          <div className="admin-form-grid admin-form-grid--padded">
            <label className="admin-checkbox-field">
              <input type="checkbox" name="negativeMarkingEnabled" checked={values.negativeMarkingEnabled} disabled={readOnly} onChange={handleChange} />
              <span>Enable negative marking</span>
            </label>
            <FormInput id="series-negative-marks" name="negativeMarks" label="Negative marks per wrong answer" type="number" min="0" step="0.01" disabled={readOnly || !values.negativeMarkingEnabled} value={values.negativeMarks} onChange={handleChange} />
            <label className="admin-checkbox-field">
              <input type="checkbox" name="randomizeQuestions" checked={values.randomizeQuestions} disabled={readOnly} onChange={handleChange} />
              <span>Randomize questions</span>
            </label>
            <label className="admin-checkbox-field">
              <input type="checkbox" name="showResultsImmediately" checked={values.showResultsImmediately} disabled={readOnly} onChange={handleChange} />
              <span>Show results immediately</span>
            </label>
          </div>

          {options.countryError && <p className="admin-notice admin-notice--error" role="alert">{options.countryError}</p>}
          {options.gradeError && <p className="admin-notice admin-notice--error" role="alert">{options.gradeError}</p>}
          {noGrades && <p className="admin-notice admin-notice--error" role="alert">Add a grade before creating a test series. <Link to="/admin/grades">Manage grades</Link></p>}
          {options.curriculumError && <p className="admin-notice admin-notice--error" role="alert">{options.curriculumError}</p>}
          {noCurriculums && <p className="admin-notice admin-notice--error" role="alert">Add a curriculum before creating a test series. <Link to="/admin/curriculums">Manage curriculums</Link></p>}
          {options.subjectError && <p className="admin-notice admin-notice--error" role="alert">{options.subjectError}</p>}
          {noSubjects && <p className="admin-notice admin-notice--error" role="alert">Add a subject before creating a test series. <Link to="/admin/subjects">Manage subjects</Link></p>}
          {options.topicError && <p className="admin-notice admin-notice--error" role="alert">{options.topicError}</p>}
          {noTopics && <p className="admin-notice admin-notice--error" role="alert">Add a test topic before creating a test series. <Link to="/admin/topics">Manage topics</Link></p>}

          <footer className="admin-modal-actions">
            <Link className="admin-button admin-button--subtle" to="/admin/test-series">Cancel</Link>
            {!readOnly && (
              <button
                className="admin-button admin-button--primary"
                type="submit"
                disabled={
                  saving
                  || !values.topic
                  || options.gradesLoading
                  || options.curriculumsLoading
                  || options.subjectsLoading
                  || options.topicsLoading
                  || Boolean(options.gradeError)
                  || Boolean(options.curriculumError)
                  || Boolean(options.subjectError)
                  || Boolean(options.topicError)
                }
              >
                {saving ? "Saving..." : mode === "create" ? "Create draft" : "Save changes"}
              </button>
            )}
          </footer>
        </form>
      </section>
    </>
  )
}

export default TestSeriesFormPage
