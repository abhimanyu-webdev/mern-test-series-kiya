import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import FormInput from "../../components/FormInput"
import FormSelect from "../../components/FormSelect"
import PageHeader from "../../components/PageHeader"
import { accountTypes } from "./accountConfig"
import { getStudentCreationOptions } from "../../services/adminApi"

const emptyValues = {
  name: "",
  email: "",
  password: "",
  confirmPassword: "",
  parentMobile: "",
  teacher: "",
  coordinator: "",
  country: "",
  grade: "",
  curriculum: "",
  subject: "",
  topic: "",
}

function PasswordVisibilityIcon({ visible }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d={visible
          ? "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"
          : "M3 3l18 18 M10.6 10.6a2 2 0 0 0 2.8 2.8 M9.9 5.2A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a13.8 13.8 0 0 1-3.2 4.1 M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7a10.5 10.5 0 0 0 4.1-.8"}
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function AccountCreatePage({ accountType }) {
  const account = accountTypes[accountType]
  const navigate = useNavigate()
  const [values, setValues] = useState(emptyValues)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [confirmPasswordVisible, setConfirmPasswordVisible] = useState(false)
  const [studentOptions, setStudentOptions] = useState({
    countries: [],
    grades: [],
    curriculums: [],
    subjects: [],
    topics: [],
    teachers: [],
    coordinators: [],
  })
  const [loadingStudentOptions, setLoadingStudentOptions] = useState(accountType === "student")
  const lowerLabel = account.label.toLowerCase()
  const grades = studentOptions.grades.filter((grade) =>
    !values.country || String(grade.country?._id || grade.country) === values.country,
  )
  const curriculums = studentOptions.curriculums.filter((curriculum) =>
    !values.grade || String(curriculum.grade?._id || curriculum.grade) === values.grade,
  )
  const subjects = studentOptions.subjects.filter((subject) =>
    !values.curriculum || String(subject.curriculum?._id || subject.curriculum) === values.curriculum,
  )
  const topics = studentOptions.topics.filter((topic) =>
    !values.subject || String(topic.subject?._id || topic.subject) === values.subject,
  )

  useEffect(() => {
    if (accountType !== "student") return undefined
    let active = true
    getStudentCreationOptions()
      .then(({ data }) => {
        if (active) setStudentOptions(data.data)
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || "Student selection options could not be loaded.")
      })
      .finally(() => {
        if (active) setLoadingStudentOptions(false)
      })
    return () => {
      active = false
    }
  }, [accountType])

  function handleChange(event) {
    const { name, value } = event.target
    setValues((current) => {
      const next = { ...current, [name]: value }
      if (name === "country") {
        next.grade = ""
        next.curriculum = ""
        next.subject = ""
        next.topic = ""
      } else if (name === "grade") {
        next.curriculum = ""
        next.subject = ""
        next.topic = ""
      } else if (name === "curriculum") {
        next.subject = ""
        next.topic = ""
      } else if (name === "subject") {
        next.topic = ""
      }
      return next
    })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError("")

    if (values.password !== values.confirmPassword) {
      setError("The password and confirmation do not match.")
      return
    }

    setSaving(true)
    try {
      const { data } = await account.create({
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
        ...(accountType === "student" ? {
          parentMobile: values.parentMobile.trim(),
          teacher: values.teacher,
          coordinator: values.coordinator,
          country: values.country,
          grade: values.grade,
          curriculum: values.curriculum,
          subject: values.subject,
          topic: values.topic,
        } : {}),
      })
      const createdAccount = data.data[account.responseKey]
      navigate(account.basePath, {
        state: { notice: `${createdAccount.name} (${createdAccount.email}) was created successfully. No OTP email was sent.` },
      })
    } catch (requestError) {
      setError(requestError.response?.data?.message || `${account.label} account could not be created. Please try again.`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader
        title={`Create ${account.label}`}
        current={`Create ${account.label}`}
        description={`Add a ${lowerLabel} account directly from the admin panel without email OTP verification.`}
      />

      {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}

      <section className="admin-panel admin-account-create-panel">
        <div className="admin-panel-heading">
          <div>
            <h2>{account.label} details</h2>
            <p>Create a secure login for a new {lowerLabel}.</p>
          </div>
        </div>
        <form className="admin-form" onSubmit={handleSubmit}>
          <div className="admin-account-create-note" role="note">
            <span aria-hidden="true">INFO</span>
            <p>
              {accountType === "teacher"
                ? "This teacher will receive the active default teacher role configured by a Super Admin. Set an initial password and share it securely; no password email is sent."
                : `OTP is skipped for this admin-created account. Set an initial password and share it securely with the ${lowerLabel}; no password email is sent.`}
            </p>
          </div>

          <div className="admin-form-grid">
            <FormInput
              id={`${accountType}-name`}
              name="name"
              label={`${account.label} name`}
              placeholder={`Enter the ${lowerLabel}'s full name`}
              autoComplete="name"
              maxLength={80}
              required
              value={values.name}
              onChange={handleChange}
            />
            <FormInput
              id={`${accountType}-email`}
              name="email"
              label="Email address"
              type="email"
              placeholder={`${lowerLabel}@example.com`}
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={254}
              required
              value={values.email}
              onChange={handleChange}
            />
            {accountType === "student" && (
              <>
                <FormInput
                  id="student-parent-mobile"
                  name="parentMobile"
                  label="Parent mobile number"
                  type="tel"
                  placeholder="+91 98765 43210"
                  autoComplete="tel"
                  maxLength={20}
                  value={values.parentMobile}
                  disabled={saving}
                  onChange={handleChange}
                />
                <FormSelect
                  id="student-teacher"
                  name="teacher"
                  label="Select teacher"
                  value={values.teacher}
                  disabled={loadingStudentOptions || saving}
                  onChange={handleChange}
                >
                  <option value="">Select a teacher</option>
                  {studentOptions.teachers.map((teacher) => (
                    <option key={teacher._id} value={teacher._id}>{teacher.name}</option>
                  ))}
                </FormSelect>
                <FormSelect
                  id="student-coordinator"
                  name="coordinator"
                  label="Select coordinator"
                  value={values.coordinator}
                  disabled={loadingStudentOptions || saving}
                  onChange={handleChange}
                >
                  <option value="">Select a coordinator</option>
                  {studentOptions.coordinators.map((coordinator) => (
                    <option key={coordinator._id} value={coordinator._id}>{coordinator.name}</option>
                  ))}
                </FormSelect>
                <FormSelect
                  id="student-country"
                  name="country"
                  label="Country"
                  value={values.country}
                  disabled={loadingStudentOptions || saving}
                  onChange={handleChange}
                >
                  <option value="">Select country</option>
                  {studentOptions.countries.map((country) => (
                    <option key={country._id} value={country._id}>{country.name}</option>
                  ))}
                </FormSelect>
                <FormSelect
                  id="student-grade"
                  name="grade"
                  label="Grade"
                  value={values.grade}
                  disabled={loadingStudentOptions || saving || !values.country}
                  onChange={handleChange}
                >
                  <option value="">Select grade</option>
                  {grades.map((grade) => (
                    <option key={grade._id} value={grade._id}>{grade.name}</option>
                  ))}
                </FormSelect>
                <FormSelect
                  id="student-curriculum"
                  name="curriculum"
                  label="Curriculum"
                  value={values.curriculum}
                  disabled={loadingStudentOptions || saving || !values.grade}
                  onChange={handleChange}
                >
                  <option value="">Select curriculum</option>
                  {curriculums.map((curriculum) => (
                    <option key={curriculum._id} value={curriculum._id}>{curriculum.name}</option>
                  ))}
                </FormSelect>
                <FormSelect
                  id="student-subject"
                  name="subject"
                  label="Subject"
                  value={values.subject}
                  disabled={loadingStudentOptions || saving || !values.curriculum}
                  onChange={handleChange}
                >
                  <option value="">Select subject</option>
                  {subjects.map((subject) => (
                    <option key={subject._id} value={subject._id}>{subject.name}</option>
                  ))}
                </FormSelect>
                <FormSelect
                  id="student-topic"
                  name="topic"
                  label="Test topic"
                  value={values.topic}
                  disabled={loadingStudentOptions || saving || !values.subject}
                  onChange={handleChange}
                >
                  <option value="">Select test topic</option>
                  {topics.map((topic) => (
                    <option key={topic._id} value={topic._id}>{topic.name}</option>
                  ))}
                </FormSelect>
              </>
            )}
            <div className="admin-form-field">
              <label htmlFor={`${accountType}-password`}>Initial password <span>*</span></label>
              <div className="admin-password-input">
                <input
                  id={`${accountType}-password`}
                  name="password"
                  className="admin-input"
                  type={passwordVisible ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={72}
                  required
                  value={values.password}
                  onChange={handleChange}
                />
                <button
                  className="admin-password-toggle"
                  type="button"
                  aria-label={passwordVisible ? "Hide initial password" : "Show initial password"}
                  aria-pressed={passwordVisible}
                  disabled={saving}
                  onClick={() => setPasswordVisible((visible) => !visible)}
                >
                  <PasswordVisibilityIcon visible={passwordVisible} />
                </button>
              </div>
              <small className="admin-account-password-hint">Use at least 8 characters.</small>
            </div>
            <div className="admin-form-field">
              <label htmlFor={`${accountType}-confirm-password`}>Confirm password <span>*</span></label>
              <div className="admin-password-input">
                <input
                  id={`${accountType}-confirm-password`}
                  name="confirmPassword"
                  className="admin-input"
                  type={confirmPasswordVisible ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={72}
                  required
                  value={values.confirmPassword}
                  onChange={handleChange}
                />
                <button
                  className="admin-password-toggle"
                  type="button"
                  aria-label={confirmPasswordVisible ? "Hide confirm password" : "Show confirm password"}
                  aria-pressed={confirmPasswordVisible}
                  disabled={saving}
                  onClick={() => setConfirmPasswordVisible((visible) => !visible)}
                >
                  <PasswordVisibilityIcon visible={confirmPasswordVisible} />
                </button>
              </div>
            </div>
          </div>

          <div className="admin-account-create-actions">
            <button className="admin-button admin-button--primary" type="submit" disabled={saving}>
              {saving ? `Creating ${lowerLabel}...` : `Create ${lowerLabel}`}
            </button>
          </div>
        </form>
      </section>
    </>
  )
}

export default AccountCreatePage
