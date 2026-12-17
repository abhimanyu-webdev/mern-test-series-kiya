import { useEffect, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import FormInput from "../../components/FormInput"
import FormSelect from "../../components/FormSelect"
import PageHeader from "../../components/PageHeader"
import { createQuestion, getQuestionById, getTestSeries, updateQuestion } from "../../services/adminApi"
import resolveAssetUrl from "../../../services/assetUrl"

const questionTypeNames = {
  single_choice: "Single choice MCQ",
  multiple_choice: "Multiple choice MCQ",
  true_false: "True / False",
  fill_blanks: "Fill in the blanks",
  short_answer: "Short answer",
  long_answer: "Long answer",
}

function blankOptions(count = 4) {
  return Array.from({ length: count }, () => ({ text: "", image: "", imageFile: null, imagePreview: "" }))
}

const initialValues = {
  country: "",
  grade: "",
  curriculum: "",
  subject: "",
  topic: "",
  testSeries: "",
  questionType: "single_choice",
  questionText: "",
  readingPassage: "",
  questionImage: "",
  questionImageFile: null,
  questionImagePreview: "",
  options: blankOptions(),
  correctOptionIndexes: [],
  correctAnswer: "true",
  acceptedAnswersText: "",
  modelAnswer: "",
  manualEvaluation: true,
  marks: "1",
  negativeMarks: "0",
  difficulty: "medium",
  explanation: "",
  solution: "",
  status: "active",
}

function QuestionFormPage({ mode }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const [values, setValues] = useState(initialValues)
  const [recordLoading, setRecordLoading] = useState(mode !== "create")
  const [saving, setSaving] = useState(false)
  const [showPreview, setShowPreview] = useState(false)
  const [error, setError] = useState("")
  const [testSeriesOptions, setTestSeriesOptions] = useState([])
  const [testSeriesLoading, setTestSeriesLoading] = useState(true)
  const [testSeriesError, setTestSeriesError] = useState("")
  const readOnly = mode === "view"

  useEffect(() => {
    let active = true
    getTestSeries({ page: 1, limit: 100, sortBy: "title", sortOrder: "asc" })
      .then(({ data }) => {
        if (active) setTestSeriesOptions(data.data.testSeries || [])
      })
      .catch((requestError) => {
        if (active) setTestSeriesError(requestError.response?.data?.message || "Test series could not be loaded.")
      })
      .finally(() => {
        if (active) setTestSeriesLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    if (mode === "create") return () => { active = false }

    getQuestionById(id)
      .then(({ data }) => {
        if (!active) return
        const record = data.data.question
        const series = record.testSeries
        const topic = series?.topic
        const subject = topic?.subject
        const curriculum = subject?.curriculum
        const grade = curriculum?.grade
        setValues({
          ...initialValues,
          country: grade?.country?._id || "",
          grade: grade?._id || "",
          curriculum: curriculum?._id || "",
          subject: subject?._id || "",
          topic: topic?._id || "",
          testSeries: series?._id || "",
          questionType: record.questionType,
          questionText: record.questionText,
          readingPassage: record.readingPassage || "",
          questionImage: record.questionImage || "",
          questionImagePreview: resolveAssetUrl(record.questionImage) || "",
          options: record.options?.length
            ? record.options.map((option) => ({
              text: typeof option === "string" ? option : option.text || "",
              image: typeof option === "string" ? "" : option.image || "",
              imageFile: null,
              imagePreview: typeof option === "string" ? "" : resolveAssetUrl(option.image) || "",
            }))
            : blankOptions(),
          correctOptionIndexes: record.correctOptionIndexes || [],
          correctAnswer: record.correctAnswer || "true",
          acceptedAnswersText: (record.acceptedAnswers || []).join("\n"),
          modelAnswer: record.modelAnswer || "",
          manualEvaluation: record.manualEvaluation,
          marks: String(record.marks),
          negativeMarks: String(record.negativeMarks || 0),
          difficulty: record.difficulty,
          explanation: record.explanation || "",
          solution: record.solution || "",
          status: record.status,
        })
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || "Question could not be loaded.")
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
    if (name === "questionType") {
      const options = value === "single_choice" || value === "multiple_choice" ? blankOptions() : []
      setValues((current) => ({
        ...current,
        questionType: value,
        options,
        correctOptionIndexes: [],
        correctAnswer: value === "true_false" ? "true" : "",
        acceptedAnswersText: "",
        modelAnswer: "",
        manualEvaluation: value === "short_answer" || value === "long_answer",
      }))
      return
    }
    setValues((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }))
  }

  function changeOption(index, text) {
    setValues((current) => ({
      ...current,
      options: current.options.map((option, optionIndex) => optionIndex === index ? { ...option, text } : option),
    }))
  }

  function changeQuestionImage(file) {
    setValues((current) => ({
      ...current,
      questionImageFile: file,
      questionImagePreview: file ? URL.createObjectURL(file) : "",
      questionImage: file ? current.questionImage : "",
    }))
  }

  function changeOptionImage(index, file) {
    setValues((current) => ({
      ...current,
      options: current.options.map((option, optionIndex) => optionIndex === index
        ? {
          ...option,
          imageFile: file,
          imagePreview: file ? URL.createObjectURL(file) : "",
          image: file ? option.image : "",
        }
        : option),
    }))
  }

  function toggleCorrectOption(index, checked) {
    setValues((current) => ({
      ...current,
      correctOptionIndexes: current.questionType === "single_choice"
        ? [index]
        : checked
          ? [...new Set([...current.correctOptionIndexes, index])]
          : current.correctOptionIndexes.filter((item) => item !== index),
    }))
  }

  function addOption() {
    if (values.options.length < 10) {
      setValues((current) => ({ ...current, options: [...current.options, ...blankOptions(1)] }))
    }
  }

  function removeOption(index) {
    if (values.questionType === "single_choice" || values.options.length <= 2) return
    setValues((current) => ({
      ...current,
      options: current.options.filter((_option, optionIndex) => optionIndex !== index),
      correctOptionIndexes: current.correctOptionIndexes
        .filter((item) => item !== index)
        .map((item) => item > index ? item - 1 : item),
    }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError("")
    setSaving(true)
    const payload = {
      testSeries: values.testSeries,
      questionType: values.questionType,
      questionText: values.questionText,
      readingPassage: values.readingPassage,
      questionImage: values.questionImage,
      questionImageFile: values.questionImageFile,
      optionImageFiles: Object.fromEntries(values.options.map((option, index) => [index, option.imageFile])),
      options: values.options.map((option) => ({ text: option.text, image: option.image })),
      correctOptionIndexes: values.correctOptionIndexes,
      correctAnswer: values.correctAnswer,
      acceptedAnswers: values.acceptedAnswersText.split(/\r?\n/).map((answer) => answer.trim()).filter(Boolean),
      modelAnswer: values.modelAnswer,
      manualEvaluation: values.manualEvaluation,
      marks: Number(values.marks),
      negativeMarks: Number(values.negativeMarks),
      difficulty: values.difficulty,
      explanation: values.explanation,
      solution: values.solution,
      status: values.status,
    }
    try {
      if (mode === "create") await createQuestion(payload)
      else await updateQuestion(id, payload)
      navigate("/admin/questions", {
        state: { notice: mode === "create" ? "Question created successfully." : "Question updated successfully." },
      })
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Question could not be saved.")
    } finally {
      setSaving(false)
    }
  }

  const isChoice = values.questionType === "single_choice" || values.questionType === "multiple_choice"

  if (recordLoading) return <p className="admin-notice" role="status">Loading question...</p>

  return (
    <>
      <PageHeader
        title={mode === "create" ? "Add question" : mode === "view" ? "Question details" : "Edit question"}
        description="Build and preview a question for the selected test series."
        current="Question Bank"
        action={<Link className="admin-button admin-button--subtle" to="/admin/questions">Back to question bank</Link>}
      />
      {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}
      <section className="admin-panel">
        <form className="admin-form" onSubmit={handleSubmit}>
          <div className="admin-panel-heading">
            <div><h2>Test series</h2><p>Select the test series for this question.</p></div>
          </div>
          <div className="admin-form-grid admin-form-grid--padded">
            <FormSelect id="question-series" name="testSeries" label="Test series" required disabled={readOnly || testSeriesLoading || Boolean(testSeriesError)} value={values.testSeries} onChange={handleChange}>
              <option value="">{testSeriesLoading ? "Loading test series..." : "Select a test series"}</option>
              {testSeriesOptions.map((item) => <option key={item._id} value={item._id}>{item.code} — {item.title}</option>)}
            </FormSelect>
          </div>

          <div className="admin-panel-heading">
            <div><h2>Question content</h2><p>Answer keys and solutions are returned only by admin-authorized APIs.</p></div>
          </div>
          <div className="admin-form-grid admin-form-grid--padded">
            <FormSelect id="question-type" name="questionType" label="Question type" disabled={readOnly} value={values.questionType} onChange={handleChange}>
              {Object.entries(questionTypeNames).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </FormSelect>
            <FormSelect id="question-difficulty" name="difficulty" label="Difficulty" disabled={readOnly} value={values.difficulty} onChange={handleChange}>
              <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
            </FormSelect>
            <div className="admin-form-field admin-form-field--full">
              <label htmlFor="question-text">Question text</label>
              <textarea id="question-text" name="questionText" className="admin-input admin-textarea" rows={4} maxLength={8000} disabled={readOnly} value={values.questionText} onChange={handleChange} />
              <small className="admin-form-help">Provide text, an image, or both.</small>
            </div>
            <div className="admin-form-field admin-form-field--full">
              <label htmlFor="reading-passage">Reading comprehension passage (optional)</label>
              <textarea id="reading-passage" name="readingPassage" className="admin-input admin-textarea" rows={8} maxLength={20000} disabled={readOnly} value={values.readingPassage} onChange={handleChange} />
              <small className="admin-form-help">This passage will appear above the question during the test.</small>
            </div>
            <div className="admin-form-field admin-form-field--full">
              <label htmlFor="question-image">Question image (optional)</label>
              <input
                id="question-image"
                className="admin-input"
                type="file"
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                disabled={readOnly}
                onChange={(event) => changeQuestionImage(event.target.files?.[0] || null)}
              />
              {values.questionImagePreview && (
                <div className="admin-question-image-preview">
                  <img src={values.questionImagePreview} alt="Question image preview" onError={(event) => { event.currentTarget.hidden = true }} />
                  {!readOnly && <button className="admin-row-action--danger" type="button" onClick={() => changeQuestionImage(null)}>Remove image</button>}
                </div>
              )}
              <small className="admin-form-help">JPG, JPEG, PNG, or WebP; maximum 5 MB.</small>
            </div>
            <FormInput id="question-marks" name="marks" label="Marks" type="number" min="0.01" step="0.01" required disabled={readOnly} value={values.marks} onChange={handleChange} />
            <FormInput id="question-negative-marks" name="negativeMarks" label="Negative marks" type="number" min="0" step="0.01" disabled={readOnly} value={values.negativeMarks} onChange={handleChange} />
            <FormSelect id="question-status" name="status" label="Status" disabled={readOnly} value={values.status} onChange={handleChange}>
              <option value="active">Active</option><option value="inactive">Inactive</option>
            </FormSelect>

            {isChoice && (
              <div className="admin-form-field admin-form-field--full">
                <div className="admin-question-options-heading">
                  <label>Options {values.questionType === "single_choice" ? "(select one correct answer)" : "(select all correct answers)"}</label>
                  {values.questionType === "multiple_choice" && !readOnly && values.options.length < 10 && (
                    <button className="admin-button admin-button--subtle" type="button" onClick={addOption}>Add option</button>
                  )}
                </div>
                <div className="admin-question-options">
                  {values.options.map((option, index) => (
                    <div className="admin-question-option" key={index}>
                      {values.questionType === "single_choice" ? (
                        <input
                          type="radio"
                          name="correct-option"
                          aria-label={`Mark option ${index + 1} correct`}
                          checked={values.correctOptionIndexes.includes(index)}
                          disabled={readOnly}
                          onChange={() => toggleCorrectOption(index, true)}
                        />
                      ) : (
                        <input
                          type="checkbox"
                          aria-label={`Mark option ${index + 1} correct`}
                          checked={values.correctOptionIndexes.includes(index)}
                          disabled={readOnly}
                          onChange={(event) => toggleCorrectOption(index, event.target.checked)}
                        />
                      )}
                      <FormInput
                        id={`question-option-${index}`}
                        label={`Option ${String.fromCharCode(65 + index)}`}
                        maxLength={1000}
                        disabled={readOnly}
                        value={option.text}
                        onChange={(event) => changeOption(index, event.target.value)}
                      />
                      <div className="admin-form-field">
                        <label htmlFor={`question-option-image-${index}`}>Option image</label>
                        <input
                          id={`question-option-image-${index}`}
                          className="admin-input"
                          type="file"
                          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                          disabled={readOnly}
                          onChange={(event) => changeOptionImage(index, event.target.files?.[0] || null)}
                        />
                        {option.imagePreview && (
                          <div className="admin-question-image-preview">
                            <img src={option.imagePreview} alt={`Option ${String.fromCharCode(65 + index)} preview`} onError={(event) => { event.currentTarget.hidden = true }} />
                            {!readOnly && <button className="admin-row-action--danger" type="button" onClick={() => changeOptionImage(index, null)}>Remove image</button>}
                          </div>
                        )}
                      </div>
                      {values.questionType === "multiple_choice" && !readOnly && values.options.length > 2 && (
                        <button className="admin-row-action--danger" type="button" onClick={() => removeOption(index)} aria-label={`Remove option ${index + 1}`}>Remove</button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {values.questionType === "true_false" && (
              <FormSelect id="question-correct-answer" label="Correct answer" disabled={readOnly} value={values.correctAnswer} onChange={(event) => setValues((current) => ({ ...current, correctAnswer: event.target.value }))}>
                <option value="true">True</option><option value="false">False</option>
              </FormSelect>
            )}
            {values.questionType === "fill_blanks" && (
              <div className="admin-form-field admin-form-field--full">
                <label htmlFor="question-accepted-answers">Accepted answers (one per line) *</label>
                <textarea id="question-accepted-answers" className="admin-input admin-textarea" rows={4} required disabled={readOnly} value={values.acceptedAnswersText} onChange={(event) => setValues((current) => ({ ...current, acceptedAnswersText: event.target.value }))} />
              </div>
            )}
            {(values.questionType === "short_answer" || values.questionType === "long_answer") && (
              <>
                <div className="admin-form-field admin-form-field--full">
                  <label htmlFor="question-model-answer">Model answer *</label>
                  <textarea id="question-model-answer" className="admin-input admin-textarea" rows={5} maxLength={8000} required disabled={readOnly} value={values.modelAnswer} onChange={(event) => setValues((current) => ({ ...current, modelAnswer: event.target.value }))} />
                </div>
                <label className="admin-checkbox-field">
                  <input type="checkbox" checked={values.manualEvaluation} disabled={readOnly} onChange={(event) => setValues((current) => ({ ...current, manualEvaluation: event.target.checked }))} />
                  <span>Requires manual evaluation</span>
                </label>
              </>
            )}
            <div className="admin-form-field admin-form-field--full">
              <label htmlFor="question-explanation">Explanation (admin only)</label>
              <textarea id="question-explanation" className="admin-input admin-textarea" rows={3} maxLength={4000} disabled={readOnly} value={values.explanation} onChange={(event) => setValues((current) => ({ ...current, explanation: event.target.value }))} />
            </div>
            <div className="admin-form-field admin-form-field--full">
              <label htmlFor="question-solution">Solution (admin only)</label>
              <textarea id="question-solution" className="admin-input admin-textarea" rows={4} maxLength={8000} disabled={readOnly} value={values.solution} onChange={(event) => setValues((current) => ({ ...current, solution: event.target.value }))} />
            </div>
          </div>

          {testSeriesError && <p className="admin-notice admin-notice--error" role="alert">{testSeriesError}</p>}
          {!testSeriesLoading && !testSeriesError && testSeriesOptions.length === 0 && (
            <p className="admin-notice admin-notice--error" role="alert">Create a test series before adding questions. <Link to="/admin/test-series">Manage test series</Link></p>
          )}

          <div className="admin-question-preview-actions">
            <button className="admin-button admin-button--subtle" type="button" onClick={() => setShowPreview((current) => !current)}>
              {showPreview ? "Hide preview" : "Preview question"}
            </button>
          </div>
          {showPreview && (
            <section className="admin-question-preview" aria-label="Question preview">
              <span className="admin-eyebrow">{questionTypeNames[values.questionType]} · {values.marks || 0} marks</span>
              {values.readingPassage && (
                <aside className="admin-reading-passage-preview">
                  <strong>Reading passage</strong>
                  <p>{values.readingPassage}</p>
                </aside>
              )}
              {values.questionText && <p>{values.questionText}</p>}
              {values.questionImagePreview && <img src={values.questionImagePreview} alt="Question visual" onError={(event) => { event.currentTarget.hidden = true }} />}
              {isChoice && <ol type="A">{values.options.map((option, index) => (
                <li key={index}>
                  {option.text && <span>{option.text}</span>}
                  {option.imagePreview && <img className="admin-question-option-image" src={option.imagePreview} alt={`Option ${index + 1}`} onError={(event) => { event.currentTarget.hidden = true }} />}
                  {!option.text && !option.imagePreview && <span>Option {index + 1} needs text or an image</span>}
                  {values.correctOptionIndexes.includes(index) && <strong> — Correct</strong>}
                </li>
              ))}</ol>}
              {values.questionType === "true_false" && <p>Correct answer: {values.correctAnswer}</p>}
              {values.questionType === "fill_blanks" && <p>Accepted answers: {values.acceptedAnswersText.split(/\r?\n/).filter(Boolean).join(", ") || "—"}</p>}
              {(values.questionType === "short_answer" || values.questionType === "long_answer") && <p>Model answer: {values.modelAnswer || "—"}</p>}
            </section>
          )}

          <footer className="admin-modal-actions">
            <Link className="admin-button admin-button--subtle" to="/admin/questions">Cancel</Link>
            {!readOnly && (
              <button
                className="admin-button admin-button--primary"
                type="submit"
                disabled={
                  saving
                  || !values.testSeries
                  || testSeriesLoading
                  || Boolean(testSeriesError)
                }
              >
                {saving ? "Saving..." : mode === "create" ? "Add question" : "Save changes"}
              </button>
            )}
          </footer>
        </form>
      </section>
    </>
  )
}

export default QuestionFormPage
