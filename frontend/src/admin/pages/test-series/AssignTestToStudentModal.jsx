import { useEffect, useState } from "react"
import { assignAdminStudentTest, getAssignableStudents } from "../../services/adminApi"

function AssignTestToStudentModal({ testSeries, onClose, onAssigned }) {
  const [students, setStudents] = useState([])
  const [search, setSearch] = useState("")
  const [selectedStudentId, setSelectedStudentId] = useState("")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    let active = true
    const timer = window.setTimeout(() => {
      setLoading(true)
      getAssignableStudents({ page: 1, limit: 100, search: search.trim() })
        .then(({ data }) => {
          if (!active) return
          setStudents(data.data.students)
          setError("")
          setSelectedStudentId((current) => (
            data.data.students.some((student) => student._id === current) ? current : ""
          ))
        })
        .catch((requestError) => {
          if (active) setError(requestError.response?.data?.message || "Student options could not be loaded.")
        })
        .finally(() => {
          if (active) setLoading(false)
        })
    }, 200)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [search])

  async function handleSubmit(event) {
    event.preventDefault()
    const student = students.find((item) => item._id === selectedStudentId)
    if (!student) {
      setError("Select a student to assign this test.")
      return
    }

    setSaving(true)
    setError("")
    try {
      await assignAdminStudentTest(student._id, testSeries._id)
      onAssigned(student)
    } catch (requestError) {
      setError(requestError.response?.data?.message || "The test could not be assigned.")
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
        className="admin-modal admin-test-assignment-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="test-assignment-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="admin-modal-header">
          <div>
            <span className="admin-eyebrow">TEST SERIES ASSIGNMENT</span>
            <h2 id="test-assignment-title">Assign test to a student</h2>
          </div>
          <button className="admin-icon-button" type="button" aria-label="Close dialog" onClick={onClose} disabled={saving}>×</button>
        </header>
        <form className="admin-form" onSubmit={handleSubmit}>
          <div className="admin-test-assignment-summary">
            <strong>{testSeries.title}</strong>
            <span>{testSeries.code} · {testSeries.totalQuestions} tokens</span>
          </div>
          <div className="admin-form-field">
            <label htmlFor="test-assignment-student-search">Find student</label>
            <input
              className="admin-input"
              id="test-assignment-student-search"
              type="search"
              maxLength={100}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name or email"
              disabled={saving}
            />
          </div>
          <div className="admin-form-field admin-test-assignment-student-select">
            <label htmlFor="test-assignment-student">Student account</label>
            <select
              className="admin-select"
              id="test-assignment-student"
              value={selectedStudentId}
              onChange={(event) => setSelectedStudentId(event.target.value)}
              disabled={loading || saving || !students.length}
              required
            >
              <option value="">
                {loading ? "Loading students…" : students.length ? "Select a student" : "No matching students"}
              </option>
              {students.map((student) => (
                <option key={student._id} value={student._id}>{student.name} · {student.email}</option>
              ))}
            </select>
            <small>Only open, published tests with enough active questions can be assigned.</small>
          </div>
          {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}
          <footer className="admin-modal-actions">
            <button className="admin-button admin-button--subtle" type="button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="admin-button admin-button--primary" type="submit" disabled={saving || loading || !selectedStudentId}>
              {saving ? "Assigning…" : "Assign test"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  )
}

export default AssignTestToStudentModal
