import { useEffect, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import FormInput from "../../components/FormInput"
import FormSelect from "../../components/FormSelect"
import PageHeader from "../../components/PageHeader"
import { createAdminRole, getAdminRoles, updateAdminRole } from "../../services/adminApi"

const emptyRole = {
  name: "",
  description: "",
  permissions: [],
  status: "active",
  defaultForTeachers: false,
}

function getErrorMessage(error, fallback) {
  return error.response?.data?.message || fallback
}

function RoleEditorPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const editing = Boolean(id)
  const [form, setForm] = useState(editing ? null : emptyRole)
  const [permissionGroups, setPermissionGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    let active = true
    getAdminRoles()
      .then(({ data }) => {
        if (!active) return
        setPermissionGroups(data.data.permissionGroups)
        if (editing) {
          const role = data.data.roles.find((item) => item._id === id)
          if (!role) {
            setError("Role not found.")
            return
          }
          setForm({
            name: role.name,
            description: role.description || "",
            permissions: role.permissions,
            status: role.status,
            defaultForTeachers: role.defaultForTeachers,
          })
        }
      })
      .catch((requestError) => {
        if (active) setError(getErrorMessage(
          requestError,
          editing ? "Role details could not be loaded." : "Available permissions could not be loaded.",
        ))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [editing, id])

  function togglePermission(group, permissionKey) {
    setForm((current) => {
      const selected = new Set(current.permissions)
      if (selected.has(permissionKey)) {
        selected.delete(permissionKey)
        if (permissionKey === `${group.key}.view`) {
          group.permissions.forEach(({ key }) => selected.delete(key))
        }
      } else {
        selected.add(permissionKey)
        if (permissionKey !== `${group.key}.view`) selected.add(`${group.key}.view`)
      }
      return { ...current, permissions: [...selected] }
    })
  }

  function toggleAllPermissions() {
    const allKeys = permissionGroups
      .filter((group) => group.assignable !== false)
      .flatMap((group) => group.permissions.map(({ key }) => key))
    const selectedAll = allKeys.every((key) => form.permissions.includes(key))
    const permissions = selectedAll ? [] : [...allKeys]
    setForm((current) => ({ ...current, permissions }))
  }

  async function saveRole(event) {
    event.preventDefault()
    setSaving(true)
    setError("")
    try {
      if (editing) {
        await updateAdminRole(id, form)
      } else {
        await createAdminRole(form)
      }
      navigate("/admin/roles-permissions", {
        state: { notice: editing ? "Role updated successfully." : "Role created successfully." },
      })
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Role could not be saved."))
    } finally {
      setSaving(false)
    }
  }

  const assignablePermissionKeys = permissionGroups
    .filter((group) => group.assignable !== false)
    .flatMap((group) => group.permissions.map(({ key }) => key))
  const allPermissionsSelected = assignablePermissionKeys.length > 0
    && assignablePermissionKeys.every((key) => form?.permissions.includes(key))

  return (
    <div className="admin-role-editor-page">
      <PageHeader
        title={editing ? "Edit role" : "Create role"}
        current={editing ? "Edit role" : "Create role"}
        parent="Roles & Permissions"
        parentTo="/admin/roles-permissions"
        description="Set a clear role name, then choose the dashboard modules and actions this role can access."
        action={(
          <Link className="admin-button admin-button--subtle" to="/admin/roles-permissions">
            Back to roles
          </Link>
        )}
      />

      {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}
      {loading ? (
        <section className="admin-panel"><p className="admin-role-empty">Loading role permissions…</p></section>
      ) : !form ? (
        <section className="admin-panel"><p className="admin-role-empty">This role could not be loaded.</p></section>
      ) : (
        <section className="admin-panel admin-role-panel">
          <form onSubmit={saveRole} className="admin-role-form">
            <div className="admin-form-grid">
              <FormInput
                id="admin-role-name"
                label="Role name"
                placeholder="e.g. Content Manager"
                value={form.name}
                maxLength={60}
                required
                onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
              />
              <FormSelect
                id="admin-role-status"
                label="Status"
                value={form.status}
                onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </FormSelect>
              <div className="admin-form-field admin-form-field--full">
                <label htmlFor="admin-role-description">Description</label>
                <textarea
                  id="admin-role-description"
                  className="admin-input admin-textarea"
                  rows="2"
                  maxLength={300}
                  placeholder="Briefly explain this role's responsibilities"
                  value={form.description}
                  onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                />
              </div>
              <div className="admin-form-field admin-form-field--full admin-role-default-field">
                <label className="admin-checkbox-field" htmlFor="admin-role-default-teachers">
                  <input
                    id="admin-role-default-teachers"
                    type="checkbox"
                    checked={form.defaultForTeachers}
                    onChange={(event) => setForm((current) => ({ ...current, defaultForTeachers: event.target.checked }))}
                  />
                  <span>Use as the default role for new teachers</span>
                </label>
                <small>When saved, this role is also assigned to existing teachers without a role.</small>
              </div>
            </div>

            <div className="admin-role-permissions-heading">
              <div>
                <span className="admin-eyebrow">ACCESS CONTROL</span>
                <h3>Permission matrix</h3>
                <p>Test Library uses Test series access. Assign tests to students separately from the Students module. Users and Roles &amp; Permissions are Super Admin-only.</p>
              </div>
              <div className="admin-role-permission-tools">
                <span className="admin-role-permission-total">
                  {form.permissions.length} <span>of {assignablePermissionKeys.length} permissions</span>
                </span>
                <label className="admin-checkbox-field admin-role-select-all">
                  <input type="checkbox" checked={allPermissionsSelected} onChange={toggleAllPermissions} />
                  <span>Select all permissions</span>
                </label>
              </div>
            </div>

            <div className="admin-role-permission-grid">
              {permissionGroups.map((group) => group.assignable === false ? (
                <fieldset className="admin-role-permission-group admin-role-permission-group--locked" key={group.key}>
                  <legend>{group.label}</legend>
                  <p>This area is reserved for Super Admin accounts and cannot be assigned to a custom role.</p>
                </fieldset>
              ) : (
                <fieldset className="admin-role-permission-group" key={group.key}>
                  <legend>{group.label}</legend>
                  <span className="admin-role-group-count">
                    {group.permissions.filter(({ key }) => form.permissions.includes(key)).length}/{group.permissions.length}
                  </span>
                  <div>
                    {group.permissions.map(({ key, label }) => (
                      <label
                        className={`admin-checkbox-field admin-role-permission-option${form.permissions.includes(key) ? " admin-role-permission-option--selected" : ""}`}
                        key={key}
                      >
                        <input
                          type="checkbox"
                          checked={form.permissions.includes(key)}
                          onChange={() => togglePermission(group, key)}
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>

            <div className="admin-role-form-actions">
              <button className="admin-button admin-button--primary" type="submit" disabled={saving}>
                {saving ? "Saving…" : editing ? "Save changes" : "Create role"}
              </button>
              <Link className="admin-button admin-button--subtle" to="/admin/roles-permissions">
                Cancel
              </Link>
            </div>
          </form>
        </section>
      )}
    </div>
  )
}

export default RoleEditorPage
