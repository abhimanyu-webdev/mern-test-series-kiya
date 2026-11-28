import { useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import FormInput from "../../components/FormInput"
import FormSelect from "../../components/FormSelect"
import PageHeader from "../../components/PageHeader"
import {
  createProvisionedUser,
  getUserCreationOptions,
} from "../../services/adminApi"

const emptyValues = {
  name: "",
  email: "",
  role: "",
  password: "",
  confirmPassword: "",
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

function CreateUserPage() {
  const navigate = useNavigate()
  const [values, setValues] = useState(emptyValues)
  const [adminRoles, setAdminRoles] = useState([])
  const [permissionGroups, setPermissionGroups] = useState([])
  const [loadingOptions, setLoadingOptions] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [confirmPasswordVisible, setConfirmPasswordVisible] = useState(false)

  useEffect(() => {
    let active = true
    getUserCreationOptions()
      .then(({ data }) => {
        if (!active) return
        setAdminRoles(data.data.adminRoles)
        setPermissionGroups(data.data.permissionGroups)
        setValues((current) => ({ ...current, role: data.data.adminRoles[0]?._id || "" }))
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.response?.data?.message || "Account roles could not be loaded.")
        }
      })
      .finally(() => {
        if (active) setLoadingOptions(false)
      })

    return () => {
      active = false
    }
  }, [])

  function handleChange(event) {
    const { name, value } = event.target
    setError("")
    setValues((current) => ({ ...current, [name]: value }))
  }

  const selectedAdminRole = adminRoles.find((role) => values.role === role._id)
  const selectedPermissionGroups = selectedAdminRole
    ? permissionGroups
      .map((group) => ({
        ...group,
        permissions: group.permissions.filter(({ key }) => selectedAdminRole.permissions.includes(key)),
      }))
      .filter((group) => group.permissions.length > 0)
    : []

  async function handleSubmit(event) {
    event.preventDefault()
    setError("")

    if (values.password !== values.confirmPassword) {
      setError("The password and confirmation do not match.")
      return
    }

    setSaving(true)
    try {
      const { data } = await createProvisionedUser({
        name: values.name.trim(),
        email: values.email.trim(),
        adminRole: values.role,
        password: values.password,
      })
      const createdUser = data.data.user
      navigate("/admin/users", {
        state: { notice: `${createdUser.name} (${createdUser.email}) was created as ${selectedAdminRole?.name || "User"}. No OTP or password email was sent.` },
      })
    } catch (requestError) {
      setError(requestError.response?.data?.message || "The account could not be created. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Create user"
        current="Create user"
        description="Create an administrator account using an active role from Roles & Permissions."
        action={<Link className="admin-button admin-button--subtle" to="/admin/users">View users</Link>}
      />

      {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}

      <section className="admin-panel admin-account-create-panel">
        <div className="admin-panel-heading">
          <div>
            <h2>Account details</h2>
            <p>New accounts are ready to sign in as soon as they are created.</p>
          </div>
        </div>
        <form className="admin-form" onSubmit={handleSubmit}>
          <div className="admin-account-create-note" role="note">
            <span aria-hidden="true">INFO</span>
            <p>All accounts created from this admin panel skip OTP verification. No password email is sent, so share the initial password securely.</p>
          </div>

          <div className="admin-form-grid">
            <FormInput
              id="provisioned-user-name"
              name="name"
              label="Full name"
              placeholder="Enter the user's full name"
              autoComplete="name"
              maxLength={80}
              required
              value={values.name}
              disabled={loadingOptions || saving}
              onChange={handleChange}
            />
            <FormInput
              id="provisioned-user-email"
              name="email"
              label="Email address"
              type="email"
              placeholder="user@example.com"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={254}
              required
              value={values.email}
              disabled={loadingOptions || saving}
              onChange={handleChange}
            />
            <FormSelect
              id="provisioned-user-role"
              name="role"
              label="Admin role"
              required
              value={values.role}
              disabled={loadingOptions || saving}
              onChange={handleChange}
            >
              {adminRoles.map((role) => <option key={role._id} value={role._id}>{role.name}</option>)}
            </FormSelect>
            {selectedAdminRole && (
              <section className="admin-user-role-permission-preview" aria-label={`${selectedAdminRole.name} role permissions`}>
                <div className="admin-user-role-permission-heading">
                  <div>
                    <span className="admin-eyebrow">ASSIGNED ACCESS</span>
                    <h3>{selectedAdminRole.name} permissions</h3>
                  </div>
                  <span>{selectedAdminRole.permissions.length} enabled</span>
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
            {adminRoles.length === 0 && !loadingOptions && (
              <div className="admin-form-field admin-form-field--full">
                <p className="admin-role-empty">
                  No active roles are available. Create one in{" "}
                  <Link to="/admin/roles-permissions">Roles &amp; Permissions</Link>. Super Admin access is not assigned through this form.
                </p>
              </div>
            )}
            <div className="admin-form-field">
              <label htmlFor="provisioned-user-password">Initial password <span>*</span></label>
              <div className="admin-password-input">
                <input
                  id="provisioned-user-password"
                  name="password"
                  className="admin-input"
                  type={passwordVisible ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={72}
                  required
                  value={values.password}
                  disabled={loadingOptions || saving}
                  onChange={handleChange}
                />
                <button
                  className="admin-password-toggle"
                  type="button"
                  aria-label={passwordVisible ? "Hide initial password" : "Show initial password"}
                  aria-pressed={passwordVisible}
                  disabled={loadingOptions || saving}
                  onClick={() => setPasswordVisible((visible) => !visible)}
                >
                  <PasswordVisibilityIcon visible={passwordVisible} />
                </button>
              </div>
              <small className="admin-account-password-hint">Use at least 8 characters.</small>
            </div>
            <div className="admin-form-field">
              <label htmlFor="provisioned-user-confirm-password">Confirm password <span>*</span></label>
              <div className="admin-password-input">
                <input
                  id="provisioned-user-confirm-password"
                  name="confirmPassword"
                  className="admin-input"
                  type={confirmPasswordVisible ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={72}
                  required
                  value={values.confirmPassword}
                  disabled={loadingOptions || saving}
                  onChange={handleChange}
                />
                <button
                  className="admin-password-toggle"
                  type="button"
                  aria-label={confirmPasswordVisible ? "Hide confirm password" : "Show confirm password"}
                  aria-pressed={confirmPasswordVisible}
                  disabled={loadingOptions || saving}
                  onClick={() => setConfirmPasswordVisible((visible) => !visible)}
                >
                  <PasswordVisibilityIcon visible={confirmPasswordVisible} />
                </button>
              </div>
            </div>
          </div>

          <div className="admin-account-create-actions">
            <button
              className="admin-button admin-button--primary"
              type="submit"
              disabled={loadingOptions || saving || adminRoles.length === 0 || !values.role}
            >
              {loadingOptions ? "Loading roles..." : saving ? "Creating account..." : "Create account"}
            </button>
          </div>
        </form>
      </section>
    </>
  )
}

export default CreateUserPage
