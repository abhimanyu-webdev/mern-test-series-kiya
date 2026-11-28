import { useEffect, useState } from "react"
import { useOutletContext } from "react-router-dom"
import ConfirmDeleteModal from "../../components/ConfirmDeleteModal"
import DataTable from "../../components/DataTable"
import FormInput from "../../components/FormInput"
import FormSelect from "../../components/FormSelect"
import PageHeader from "../../components/PageHeader"
import StatusBadge from "../../components/StatusBadge"
import {
  assignAdminRole,
  createAdminRole,
  deleteAdminRole,
  getAdminAccounts,
  getAdminRoles,
  updateAdminRole,
} from "../../services/adminApi"

const emptyRole = {
  name: "",
  description: "",
  permissions: [],
  status: "active",
}

function getErrorMessage(error, fallback) {
  return error.response?.data?.message || fallback
}

function RolePermissionPage() {
  const { user } = useOutletContext()
  const [roles, setRoles] = useState([])
  const [accounts, setAccounts] = useState([])
  const [permissionGroups, setPermissionGroups] = useState([])
  const [assignmentDrafts, setAssignmentDrafts] = useState({})
  const [form, setForm] = useState(null)
  const [editingRole, setEditingRole] = useState(null)
  const [roleToDelete, setRoleToDelete] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [savingAccount, setSavingAccount] = useState("")
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  async function loadData() {
    try {
      const [roleResponse, accountResponse] = await Promise.all([
        getAdminRoles(),
        getAdminAccounts(),
      ])
      applyData(roleResponse, accountResponse)
      setLoading(false)
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Roles and dashboard accounts could not be loaded."))
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    Promise.all([getAdminRoles(), getAdminAccounts()])
      .then(([roleResponse, accountResponse]) => {
        if (active) applyData(roleResponse, accountResponse)
      })
      .catch((requestError) => {
        if (active) setError(getErrorMessage(requestError, "Roles and dashboard accounts could not be loaded."))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  function applyData(roleResponse, accountResponse) {
    const nextRoles = roleResponse.data.data.roles
    const nextAccounts = accountResponse.data.data.accounts
    setRoles(nextRoles)
    setAccounts(nextAccounts)
    setPermissionGroups(roleResponse.data.data.permissionGroups)
    setError("")
    setAssignmentDrafts(Object.fromEntries(
      nextAccounts.map((account) => [account._id, account.adminRole?._id || ""]),
    ))
  }

  function startCreate() {
    setEditingRole(null)
    setForm({ ...emptyRole, permissions: [] })
    setError("")
    setNotice("")
  }

  function startEdit(role) {
    setEditingRole(role)
    setForm({
      name: role.name,
      description: role.description || "",
      permissions: role.permissions,
      status: role.status,
    })
    setError("")
    setNotice("")
  }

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
    const allKeys = permissionGroups.flatMap((group) => group.permissions.map(({ key }) => key))
    const hasAll = allKeys.every((key) => form.permissions.includes(key))
    setForm((current) => ({
      ...current,
      permissions: hasAll ? [] : allKeys,
    }))
  }

  async function saveRole(event) {
    event.preventDefault()
    setSaving(true)
    setError("")
    setNotice("")
    try {
      if (editingRole) {
        await updateAdminRole(editingRole._id, form)
        setNotice("Role updated successfully.")
      } else {
        await createAdminRole(form)
        setNotice("Role created successfully.")
      }
      setEditingRole(null)
      setForm(null)
      setLoading(true)
      await loadData()
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Role could not be saved."))
    } finally {
      setSaving(false)
    }
  }

  async function saveAssignment(account) {
    setSavingAccount(account._id)
    setError("")
    setNotice("")
    try {
      const nextRole = assignmentDrafts[account._id] || null
      await assignAdminRole(account._id, nextRole)
      setNotice(`Access updated for ${account.name}.`)
      setLoading(true)
      await loadData()
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Administrator access could not be updated."))
    } finally {
      setSavingAccount("")
    }
  }

  async function confirmDeleteRole() {
    if (!roleToDelete) return
    setDeleting(true)
    setError("")
    try {
      await deleteAdminRole(roleToDelete._id)
      setNotice(`${roleToDelete.name} deleted successfully.`)
      setRoleToDelete(null)
      setLoading(true)
      await loadData()
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Role could not be deleted."))
      setRoleToDelete(null)
    } finally {
      setDeleting(false)
    }
  }

  const roleColumns = [
    {
      key: "role",
      label: "Role",
      render: (role) => (
        <div className="admin-role-name">
          <strong>{role.name}</strong>
          <small>{role.description || "No description"}</small>
        </div>
      ),
    },
    {
      key: "permissions",
      label: "Permissions",
      render: (role) => <span>{role.permissions.length} enabled</span>,
    },
    {
      key: "assignedAccountCount",
      label: "Assigned accounts",
      render: (role) => <span>{role.assignedAccountCount}</span>,
    },
    { key: "status", label: "Status", render: (role) => <StatusBadge status={role.status} /> },
    {
      key: "actions",
      label: "Actions",
      render: (role) => (
        <div className="admin-row-actions">
          <button type="button" onClick={() => startEdit(role)} aria-label={`Edit ${role.name}`}>Edit</button>
          <button
            type="button"
            className="admin-row-action--danger"
            onClick={() => setRoleToDelete(role)}
            disabled={role.assignedAccountCount > 0}
            aria-label={`Delete ${role.name}`}
          >
            Delete
          </button>
        </div>
      ),
    },
  ]
  const allPermissionKeys = permissionGroups.flatMap((group) => group.permissions.map(({ key }) => key))
  const selectedPermissionCount = form?.permissions.length || 0
  const allPermissionsSelected = allPermissionKeys.length > 0
    && allPermissionKeys.every((key) => form?.permissions.includes(key))

  return (
    <>
      <PageHeader
        title="Roles & Permissions"
        current="Roles & Permissions"
        description="Create dashboard roles, control module access, and assign roles to admin or teacher accounts."
        action={(
          <button className="admin-button admin-button--primary" type="button" onClick={startCreate}>
            <span aria-hidden="true">+</span> Create role
          </button>
        )}
      />

      {notice && <p className="admin-notice admin-notice--success" role="status">{notice}</p>}
      {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}

      <section className="admin-panel admin-role-panel">
        <div className="admin-panel-heading">
          <div>
            <h2>Dashboard roles</h2>
            <p>Each role controls access to the matching dashboard modules and actions.</p>
          </div>
        </div>
        <DataTable
          columns={roleColumns}
          rows={roles}
          rowKey={(role) => role._id}
          loading={loading}
          emptyTitle="No custom roles yet"
          emptyDescription="Create a role, choose its permissions, then assign it to an admin or tutor account."
          emptyAction={!loading && (
            <button className="admin-button admin-button--primary" type="button" onClick={startCreate}>
              Create your first role
            </button>
          )}
        />
      </section>

      {form && (
        <section className="admin-panel admin-role-panel">
          <div className="admin-panel-heading">
            <div>
              <h2>{editingRole ? `Edit ${editingRole.name}` : "Create a role"}</h2>
              <p>Grant only the access this team role needs. View access is required for other actions.</p>
            </div>
            <button className="admin-button admin-button--subtle" type="button" onClick={() => { setEditingRole(null); setForm(null) }}>
              Cancel
            </button>
          </div>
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
                  value={form?.description || ""}
                  onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                />
              </div>
            </div>

            <div className="admin-role-permissions-heading">
              <div>
                <span className="admin-eyebrow">ACCESS CONTROL</span>
                <h3>Permission matrix</h3>
                <p>Super Admin access is reserved and cannot be granted by a custom role.</p>
              </div>
              <div className="admin-role-permission-tools">
                <span className="admin-role-permission-total">
                  {selectedPermissionCount} <span>of {allPermissionKeys.length} permissions</span>
                </span>
                <label className="admin-checkbox-field admin-role-select-all">
                  <input
                    type="checkbox"
                    checked={allPermissionsSelected}
                    onChange={toggleAllPermissions}
                  />
                  <span>Select all permissions</span>
                </label>
              </div>
            </div>

            <div className="admin-role-permission-grid">
              {permissionGroups.map((group) => (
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
                {saving ? "Saving..." : editingRole ? "Save changes" : "Create role"}
              </button>
              <button className="admin-button admin-button--subtle" type="button" onClick={() => { setEditingRole(null); setForm(null) }}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="admin-panel admin-role-panel">
        <div className="admin-panel-heading">
          <div>
            <h2>Dashboard role assignments</h2>
            <p>Assign permissions to administrators and tutors. Unassigned administrators retain Super Admin access.</p>
          </div>
        </div>
        {loading ? (
          <p className="admin-role-empty">Loading dashboard accounts...</p>
        ) : accounts.length ? (
          <div className="admin-table-scroll">
            <table className="admin-table admin-role-assignments">
              <thead>
                <tr><th scope="col">Account</th><th scope="col">Role</th><th scope="col">Action</th></tr>
              </thead>
              <tbody>
                {accounts.map((account) => {
                  const currentRole = account.adminRole?._id || ""
                  const selectedRole = assignmentDrafts[account._id] ?? currentRole
                  const isSelf = account._id === user.id
                  return (
                    <tr key={account._id}>
                      <td>
                        <strong>{account.name}</strong>
                        <small>{account.email}</small>
                        <small>{account.role === "tutor" ? "Teacher" : "Admin"}</small>
                      </td>
                      <td>
                        <select
                          aria-label={`Role for ${account.name}`}
                          value={selectedRole}
                          disabled={isSelf}
                          onChange={(event) => setAssignmentDrafts((current) => ({ ...current, [account._id]: event.target.value }))}
                        >
                          <option value="">
                            {account.role === "admin" ? "Super Admin — full access" : "No dashboard access"}
                          </option>
                          {roles.map((role) => (
                            <option key={role._id} value={role._id} disabled={role.status !== "active"}>
                              {role.name}{role.status !== "active" ? " (inactive)" : ""}
                            </option>
                          ))}
                        </select>
                        {isSelf && <small className="admin-role-self-note">Your own access is protected.</small>}
                      </td>
                      <td>
                        <button
                          className="admin-button admin-button--subtle"
                          type="button"
                          onClick={() => saveAssignment(account)}
                          disabled={isSelf || savingAccount === account._id || selectedRole === currentRole}
                        >
                          {savingAccount === account._id ? "Saving..." : "Save role"}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="admin-role-empty">No dashboard accounts are available.</p>
        )}
      </section>

      <ConfirmDeleteModal
        title={roleToDelete?.name}
        message="This role cannot be restored. Reassign all accounts using this role before deletion."
        busy={deleting}
        onCancel={() => !deleting && setRoleToDelete(null)}
        onConfirm={confirmDeleteRole}
      />
    </>
  )
}

export default RolePermissionPage
