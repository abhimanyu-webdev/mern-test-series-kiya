import { useEffect, useState } from "react"
import FormInput from "../../components/FormInput"
import FormSelect from "../../components/FormSelect"
import {
  assignAdminStudentTest,
  getAdminStudentWallet,
  getAssignableTestSeries,
  grantAdminStudentTokens,
  getStudentCreationOptions,
  revokeAdminStudentTest,
} from "../../services/adminApi"

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value))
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

function formatTokenDate(value) {
  if (!value) return "—"
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value))
}

function StudentWalletControls({ studentId, canManageTokens, canAssignTests, onBalanceChange }) {
  const [wallet, setWallet] = useState(null)
  const [testSeries, setTestSeries] = useState([])
  const [amount, setAmount] = useState("")
  const [note, setNote] = useState("")
  const [selectedSeries, setSelectedSeries] = useState("")
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  useEffect(() => {
    let active = true
    const requests = [getAdminStudentWallet(studentId)]
    if (canAssignTests) requests.push(getAssignableTestSeries())
    Promise.all(requests)
      .then(([walletResponse, seriesResponse]) => {
        if (!active) return
        setWallet(walletResponse.data.data.wallet)
        setTestSeries(seriesResponse?.data.data.testSeries || [])
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || "Student wallet details could not be loaded.")
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [canAssignTests, studentId])

  async function handleGrant() {
    setBusy(true)
    setError("")
    setNotice("")
    try {
      const { data } = await grantAdminStudentTokens(studentId, {
        amount: Number(amount),
        note: note.trim(),
      })
      setWallet(data.data.wallet)
      onBalanceChange(studentId, data.data.wallet.balance)
      setAmount("")
      setNote("")
      setNotice("Tokens granted successfully.")
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Tokens could not be granted.")
    } finally {
      setBusy(false)
    }
  }

  async function handleAssign() {
    if (!selectedSeries) return
    setBusy(true)
    setError("")
    setNotice("")
    try {
      const { data } = await assignAdminStudentTest(studentId, selectedSeries)
      setWallet(data.data.wallet)
      setSelectedSeries("")
      setNotice("Test assigned. The student must complete it before starting other tests.")
    } catch (requestError) {
      setError(requestError.response?.data?.message || "The test could not be assigned.")
    } finally {
      setBusy(false)
    }
  }

  async function handleRevoke(assignmentId) {
    setBusy(true)
    setError("")
    setNotice("")
    try {
      const { data } = await revokeAdminStudentTest(studentId, assignmentId)
      setWallet(data.data.wallet)
      setNotice("Pending test assignment removed.")
    } catch (requestError) {
      setError(requestError.response?.data?.message || "The test assignment could not be removed.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="admin-student-wallet" aria-label="Student wallet and assigned tests">
      <header className="admin-student-wallet-heading">
        <div>
          <span className="admin-eyebrow">LEARNING CREDITS</span>
          <h3>Tokens & assigned tests</h3>
        </div>
        <strong>{loading ? "…" : wallet?.balance ?? 0} <span>tokens available</span></strong>
      </header>
      {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}
      {notice && <p className="admin-notice admin-notice--success" role="status">{notice}</p>}
      {loading ? (
        <p className="admin-student-wallet-muted">Loading wallet activity…</p>
      ) : (
        <>
          <div className="admin-student-wallet-stats">
            <span>Granted <strong>{wallet.totalGranted}</strong></span>
            <span>Used <strong>{wallet.totalUsed}</strong></span>
          </div>
          {(canManageTokens || canAssignTests) && (
            <div className="admin-student-wallet-actions">
              {canManageTokens && (
              <div className="admin-student-wallet-action">
                <h4>Grant tokens</h4>
                <div className="admin-student-wallet-form admin-student-wallet-form--grant">
                  <input
                    className="admin-input"
                    type="number"
                    min="1"
                    step="1"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    aria-label="Token amount"
                    placeholder="Number of tokens"
                    disabled={busy}
                  />
                  <input
                    className="admin-input"
                    type="text"
                    maxLength={160}
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    aria-label="Token grant note"
                    placeholder="Optional note"
                    disabled={busy}
                  />
                  <button className="admin-button admin-button--primary" type="button" onClick={handleGrant} disabled={busy || !amount}>
                    {busy ? "Saving…" : "Grant"}
                  </button>
                </div>
              </div>
              )}
              {canAssignTests && (
              <div className="admin-student-wallet-action">
                <h4>Assign a test</h4>
                <div className="admin-student-wallet-form admin-student-wallet-form--assign">
                  <select
                    className="admin-select"
                    value={selectedSeries}
                    onChange={(event) => setSelectedSeries(event.target.value)}
                    aria-label="Test series to assign"
                    disabled={busy || !testSeries.length}
                  >
                    <option value="">Select an available test</option>
                    {testSeries.map((series) => (
                      <option key={series._id} value={series._id}>
                        {series.title} · {series.totalQuestions} tokens
                      </option>
                    ))}
                  </select>
                  <button className="admin-button admin-button--primary" type="button" onClick={handleAssign} disabled={busy || !selectedSeries}>
                    {busy ? "Saving…" : "Assign test"}
                  </button>
                </div>
                {!testSeries.length && <small className="admin-student-wallet-muted">No published, open tests are ready to assign.</small>}
              </div>
              )}
            </div>
          )}
          <div className="admin-student-wallet-history">
            <h4>Assigned tests</h4>
            {wallet.assignments.length ? (
              <ul>
                {wallet.assignments.map((assignment) => (
                  <li key={assignment.id}>
                    <span>
                      <strong>{assignment.testSeries?.title || "Unavailable test"}</strong>
                      <small>{assignment.testSeries?.tokenCost ?? 0} tokens · {formatTokenDate(assignment.assignedAt)}</small>
                    </span>
                    <span className={`admin-student-assignment-status admin-student-assignment-status--${assignment.status}`}>
                      {assignment.status}
                    </span>
                    {canAssignTests && assignment.status === "assigned" && !assignment.attemptId && (
                      <button className="admin-row-action--danger" type="button" onClick={() => handleRevoke(assignment.id)} disabled={busy}>
                        Remove
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            ) : <p className="admin-student-wallet-muted">No tests have been assigned.</p>}
          </div>
          <div className="admin-student-wallet-history">
            <h4>Recent token activity</h4>
            {wallet.transactions.length ? (
              <ul>
                {wallet.transactions.slice(0, 8).map((transaction) => (
                  <li key={transaction.id}>
                    <span>
                      <strong>{transaction.type === "grant" ? transaction.note || "Tokens granted" : transaction.testSeriesTitle || "Test attempt"}</strong>
                      <small>{formatTokenDate(transaction.createdAt)}</small>
                    </span>
                    <strong className={transaction.type === "grant" ? "admin-token-credit" : "admin-token-debit"}>
                      {transaction.type === "grant" ? "+" : "−"}{transaction.amount}
                    </strong>
                  </li>
                ))}
              </ul>
            ) : <p className="admin-student-wallet-muted">No token activity yet.</p>}
          </div>
        </>
      )}
    </section>
  )
}

function AccountForm({
  account,
  accountLabel,
  mode,
  adminRoles = [],
  permissionGroups = [],
  showAdminRole = false,
  isStudent = false,
  canManageStudentTokens = false,
  canAssignStudentTests = false,
  onStudentBalanceChange = () => {},
  onClose,
  onSave,
}) {
  const [values, setValues] = useState({
    name: account.name,
    email: account.email,
    adminRole: account.adminRole?._id || "",
    password: "",
    confirmPassword: "",
    parentMobile: account.parentMobile || "",
    teacher: account.teacher?._id || account.teacher || "",
    coordinator: account.coordinator?._id || account.coordinator || "",
    country: account.country?._id || account.country || "",
    grade: account.grade?._id || account.grade || "",
    curriculum: account.curriculum?._id || account.curriculum || "",
    subject: account.subject?._id || account.subject || "",
    topic: account.topic?._id || account.topic || "",
  })
  const [studentOptions, setStudentOptions] = useState({
    countries: [],
    grades: [],
    curriculums: [],
    subjects: [],
    topics: [],
    teachers: [],
    coordinators: [],
  })
  const [loadingStudentOptions, setLoadingStudentOptions] = useState(isStudent)
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [confirmPasswordVisible, setConfirmPasswordVisible] = useState(false)
  const readOnly = mode === "view"
  useEffect(() => {
    if (!isStudent) return undefined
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
  }, [isStudent])
  const selectedPermissionGroups = showAdminRole
    ? permissionGroups
      .map((group) => ({
        ...group,
        permissions: group.permissions.filter(({ key }) => account.adminRole?.permissions?.includes(key)),
      }))
      .filter((group) => group.permissions.length > 0)
    : []

  async function handleSubmit(event) {
    event.preventDefault()
    setError("")
    if ((values.password || values.confirmPassword) && values.password !== values.confirmPassword) {
      setError("The new password and confirmation do not match.")
      return
    }

    setSaving(true)
    try {
      await onSave({
        name: values.name.trim(),
        email: values.email.trim(),
        ...(showAdminRole ? { adminRole: values.adminRole } : {}),
        ...(values.password ? { password: values.password } : {}),
        ...(isStudent ? {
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
    } catch (saveError) {
      setError(saveError.response?.data?.message || `${accountLabel} could not be updated. Please try again.`)
    } finally {
      setSaving(false)
    }
  }

  function handleBackdropClick(event) {
    if (event.target === event.currentTarget && !saving) onClose()
  }

  function handleStudentChange(event) {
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
      } else if (name === "subject") next.topic = ""
      return next
    })
  }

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

  return (
    <div className="admin-modal-backdrop" onMouseDown={handleBackdropClick}>
      <section
        className="admin-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-form-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="admin-modal-header">
          <div>
            <span className="admin-eyebrow">{accountLabel.toUpperCase()} MANAGEMENT</span>
            <h2 id="account-form-title">{readOnly ? `${accountLabel} details` : `Edit ${accountLabel.toLowerCase()}`}</h2>
          </div>
          <button className="admin-icon-button" type="button" aria-label="Close dialog" onClick={onClose} disabled={saving}>×</button>
        </header>

        <form className="admin-form" onSubmit={handleSubmit}>
          <div className="admin-form-grid">
            <FormInput
              id="account-edit-name"
              name="name"
              label={`${accountLabel} name`}
              maxLength={80}
              required
              disabled={readOnly || saving}
              value={values.name}
              onChange={(event) => setValues((current) => ({ ...current, name: event.target.value }))}
            />
            <FormInput
              id="account-edit-email"
              name="email"
              label="Email address"
              type="email"
              maxLength={254}
              required
              disabled={readOnly || saving}
              value={values.email}
              onChange={(event) => setValues((current) => ({ ...current, email: event.target.value }))}
            />
            {isStudent && (
              <>
                {readOnly ? (
                  <>
                    <div className="admin-form-field">
                      <span className="admin-account-detail-label">Parent mobile number</span>
                      <span className="admin-account-detail-value">{account.parentMobile || "—"}</span>
                    </div>
                    <div className="admin-form-field">
                      <span className="admin-account-detail-label">Teacher</span>
                      <span className="admin-account-detail-value">{account.teacher?.name || "—"}</span>
                    </div>
                    <div className="admin-form-field">
                      <span className="admin-account-detail-label">Coordinator</span>
                      <span className="admin-account-detail-value">{account.coordinator?.name || "—"}</span>
                    </div>
                    <div className="admin-form-field">
                      <span className="admin-account-detail-label">Country</span>
                      <span className="admin-account-detail-value">{account.country?.name || "—"}</span>
                    </div>
                    <div className="admin-form-field">
                      <span className="admin-account-detail-label">Grade</span>
                      <span className="admin-account-detail-value">{account.grade?.name || "—"}</span>
                    </div>
                    <div className="admin-form-field">
                      <span className="admin-account-detail-label">Curriculum</span>
                      <span className="admin-account-detail-value">{account.curriculum?.name || "—"}</span>
                    </div>
                    <div className="admin-form-field">
                      <span className="admin-account-detail-label">Subject</span>
                      <span className="admin-account-detail-value">{account.subject?.name || "—"}</span>
                    </div>
                    <div className="admin-form-field">
                      <span className="admin-account-detail-label">Test topic</span>
                      <span className="admin-account-detail-value">{account.topic?.name || "—"}</span>
                    </div>
                  </>
                ) : (
                  <>
                    <FormInput
                      id="account-edit-parent-mobile"
                      name="parentMobile"
                      label="Parent mobile number"
                      type="tel"
                      placeholder="+91 98765 43210"
                      maxLength={20}
                      value={values.parentMobile}
                      disabled={loadingStudentOptions || saving}
                      onChange={handleStudentChange}
                    />
                    <FormSelect id="account-edit-teacher" name="teacher" label="Select teacher" value={values.teacher} disabled={loadingStudentOptions || saving} onChange={handleStudentChange}>
                      <option value="">Select a teacher</option>
                      {studentOptions.teachers.map((teacher) => <option key={teacher._id} value={teacher._id}>{teacher.name}</option>)}
                    </FormSelect>
                    <FormSelect id="account-edit-coordinator" name="coordinator" label="Select coordinator" value={values.coordinator} disabled={loadingStudentOptions || saving} onChange={handleStudentChange}>
                      <option value="">Select a coordinator</option>
                      {studentOptions.coordinators.map((coordinator) => <option key={coordinator._id} value={coordinator._id}>{coordinator.name}</option>)}
                    </FormSelect>
                    <FormSelect id="account-edit-country" name="country" label="Country" value={values.country} disabled={loadingStudentOptions || saving} onChange={handleStudentChange}>
                      <option value="">Select country</option>
                      {studentOptions.countries.map((country) => <option key={country._id} value={country._id}>{country.name}</option>)}
                    </FormSelect>
                    <FormSelect id="account-edit-grade" name="grade" label="Grade" value={values.grade} disabled={loadingStudentOptions || saving || !values.country} onChange={handleStudentChange}>
                      <option value="">Select grade</option>
                      {grades.map((grade) => <option key={grade._id} value={grade._id}>{grade.name}</option>)}
                    </FormSelect>
                    <FormSelect id="account-edit-curriculum" name="curriculum" label="Curriculum" value={values.curriculum} disabled={loadingStudentOptions || saving || !values.grade} onChange={handleStudentChange}>
                      <option value="">Select curriculum</option>
                      {curriculums.map((curriculum) => <option key={curriculum._id} value={curriculum._id}>{curriculum.name}</option>)}
                    </FormSelect>
                    <FormSelect id="account-edit-subject" name="subject" label="Subject" value={values.subject} disabled={loadingStudentOptions || saving || !values.curriculum} onChange={handleStudentChange}>
                      <option value="">Select subject</option>
                      {subjects.map((subject) => <option key={subject._id} value={subject._id}>{subject.name}</option>)}
                    </FormSelect>
                    <FormSelect id="account-edit-topic" name="topic" label="Test topic" value={values.topic} disabled={loadingStudentOptions || saving || !values.subject} onChange={handleStudentChange}>
                      <option value="">Select test topic</option>
                      {topics.map((topic) => <option key={topic._id} value={topic._id}>{topic.name}</option>)}
                    </FormSelect>
                  </>
                )}
              </>
            )}
            {showAdminRole && !readOnly && (
              <FormSelect
                id="account-edit-admin-role"
                name="adminRole"
                label="Admin role"
                required
                disabled={saving}
                value={values.adminRole}
                onChange={(event) => setValues((current) => ({ ...current, adminRole: event.target.value }))}
              >
                {adminRoles.map((role) => <option key={role._id} value={role._id}>{role.name}</option>)}
              </FormSelect>
            )}
            {!readOnly && (
              <>
                <div className="admin-form-field">
                  <label htmlFor="account-edit-password">New password</label>
                  <div className="admin-password-input">
                    <input
                      id="account-edit-password"
                      name="password"
                      className="admin-input"
                      type={passwordVisible ? "text" : "password"}
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={72}
                      value={values.password}
                      disabled={saving}
                      onChange={(event) => setValues((current) => ({ ...current, password: event.target.value }))}
                    />
                    <button
                      className="admin-password-toggle"
                      type="button"
                      aria-label={passwordVisible ? "Hide new password" : "Show new password"}
                      aria-pressed={passwordVisible}
                      disabled={saving}
                      onClick={() => setPasswordVisible((visible) => !visible)}
                    >
                      <PasswordVisibilityIcon visible={passwordVisible} />
                    </button>
                  </div>
                  <small className="admin-account-password-hint">Leave blank to keep the current password.</small>
                </div>
                <div className="admin-form-field">
                  <label htmlFor="account-edit-confirm-password">Confirm new password</label>
                  <div className="admin-password-input">
                    <input
                      id="account-edit-confirm-password"
                      name="confirmPassword"
                      className="admin-input"
                      type={confirmPasswordVisible ? "text" : "password"}
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={72}
                      value={values.confirmPassword}
                      disabled={saving}
                      onChange={(event) => setValues((current) => ({ ...current, confirmPassword: event.target.value }))}
                    />
                    <button
                      className="admin-password-toggle"
                      type="button"
                      aria-label={confirmPasswordVisible ? "Hide password confirmation" : "Show password confirmation"}
                      aria-pressed={confirmPasswordVisible}
                      disabled={saving}
                      onClick={() => setConfirmPasswordVisible((visible) => !visible)}
                    >
                      <PasswordVisibilityIcon visible={confirmPasswordVisible} />
                    </button>
                  </div>
                </div>
              </>
            )}
            {readOnly && (
              <>
                {showAdminRole && (
                  <div className="admin-form-field admin-form-field--full">
                    <span className="admin-account-detail-label">Admin role</span>
                    <span className="admin-account-status admin-account-status--verified">
                      {account.adminRole?.name || "Role unavailable"}
                    </span>
                  </div>
                )}
                <div className="admin-form-field">
                  <span className="admin-account-detail-label">Email verification</span>
                  <span className={`admin-account-status${account.emailVerified ? " admin-account-status--verified" : ""}`}>
                    {account.emailVerified ? "Verified" : "Unverified"}
                  </span>
                </div>
                <div className="admin-form-field">
                  <span className="admin-account-detail-label">Joined</span>
                  <span className="admin-account-detail-value">{formatDate(account.createdAt)}</span>
                </div>
              </>
            )}
            {showAdminRole && readOnly && (
              <section className="admin-user-role-permission-preview" aria-label={`${account.adminRole?.name || "Admin"} role permissions`}>
                <div className="admin-user-role-permission-heading">
                  <div>
                    <span className="admin-eyebrow">ASSIGNED ACCESS</span>
                    <h3>{account.adminRole?.name || "Admin role"} permissions</h3>
                  </div>
                  <span>{account.adminRole?.permissions?.length || 0} enabled</span>
                </div>
                {selectedPermissionGroups.length > 0 ? (
                  <div className="admin-role-permission-grid">
                    {selectedPermissionGroups.map((group) => (
                      <fieldset className="admin-role-permission-group" key={group.key}>
                        <legend>{group.label}</legend>
                        <div>
                          {group.permissions.map((permission) => (
                            <span className="admin-user-role-permission-chip" key={permission.key}>
                              {permission.label}
                            </span>
                          ))}
                        </div>
                      </fieldset>
                    ))}
                  </div>
                ) : (
                  <p className="admin-role-empty">This role currently has no permissions.</p>
                )}
              </section>
            )}
            {isStudent && readOnly && (canManageStudentTokens || canAssignStudentTests) && (
              <div className="admin-form-field admin-form-field--full">
                <StudentWalletControls
                  studentId={account._id}
                  canManageTokens={canManageStudentTokens}
                  canAssignTests={canAssignStudentTests}
                  onBalanceChange={onStudentBalanceChange}
                />
              </div>
            )}
          </div>

          {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}

          <footer className="admin-modal-actions">
            <button className="admin-button admin-button--subtle" type="button" onClick={onClose} disabled={saving}>
              {readOnly ? "Close" : "Cancel"}
            </button>
            {!readOnly && (
              <button className="admin-button admin-button--primary" type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save changes"}
              </button>
            )}
          </footer>
        </form>
      </section>
    </div>
  )
}

export default AccountForm
