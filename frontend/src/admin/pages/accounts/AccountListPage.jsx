import { useEffect, useState } from "react"
import { Link, useLocation } from "react-router-dom"
import ConfirmDeleteModal from "../../components/ConfirmDeleteModal"
import DataTable from "../../components/DataTable"
import FilterBar from "../../components/FilterBar"
import PageHeader from "../../components/PageHeader"
import Pagination from "../../components/Pagination"
import SearchBar from "../../components/SearchBar"
import useAdminPermissions from "../../hooks/useAdminPermissions"
import AccountForm from "./AccountForm"
import StudentTokenGrantModal from "./StudentTokenGrantModal"
import { accountTypes } from "./accountConfig"

const pageSize = 10

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value))
}

function getInitials(name) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase()
}

function AccountListPage({ accountType }) {
  const account = accountTypes[accountType]
  const { can } = useAdminPermissions()
  const location = useLocation()
  const [accounts, setAccounts] = useState([])
  const [adminRoles, setAdminRoles] = useState([])
  const [permissionGroups, setPermissionGroups] = useState([])
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 0 })
  const [query, setQuery] = useState("")
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [successNotice, setSuccessNotice] = useState("")
  const [formMode, setFormMode] = useState("")
  const [selectedAccount, setSelectedAccount] = useState(null)
  const [accountToDelete, setAccountToDelete] = useState(null)
  const [studentForTokenGrant, setStudentForTokenGrant] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const lowerPlural = account.plural.toLowerCase()

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(query.trim())
      setPage(1)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [query])

  useEffect(() => {
    if (!account.options) return undefined
    let active = true
    account.options()
      .then(({ data }) => {
        if (!active) return
        setAdminRoles(data.data.adminRoles)
        setPermissionGroups(data.data.permissionGroups)
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.response?.data?.message || "User role options could not be loaded.")
        }
      })
    return () => {
      active = false
    }
  }, [account])

  useEffect(() => {
    let active = true
    account.list({ page, limit: pageSize, search })
      .then(({ data }) => {
        if (!active) return
        setAccounts(data.data[account.collectionKey])
        setPagination(data.pagination)
        setError("")
      })
      .catch((requestError) => {
        if (!active) return
        setError(requestError.response?.data?.message || `${account.plural} could not be loaded. Please try again.`)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [account, page, search, refreshKey])

  function handleSearch(value) {
    setError("")
    setLoading(value.trim() !== search || page !== 1)
    setQuery(value)
  }

  function handlePageChange(nextPage) {
    setError("")
    setLoading(true)
    setPage(nextPage)
  }

  function closeForm() {
    setFormMode("")
    setSelectedAccount(null)
  }

  async function saveAccount(values) {
    await account.update(selectedAccount._id, values)
    setSuccessNotice(`${values.name} updated successfully.`)
    closeForm()
    setLoading(true)
    setRefreshKey((current) => current + 1)
  }

  async function confirmDeleteAccount() {
    if (!accountToDelete) return
    setDeleting(true)
    setError("")
    setSuccessNotice("")
    try {
      await account.remove(accountToDelete._id)
      setSuccessNotice(`${accountToDelete.name} deleted successfully.`)
      setAccountToDelete(null)
      setLoading(true)
      setPage((current) => Math.min(
        current,
        Math.max(1, Math.ceil((pagination.total - 1) / pageSize)),
      ))
      setRefreshKey((current) => current + 1)
    } catch (requestError) {
      setError(requestError.response?.data?.message || `${account.label} could not be deleted.`)
      setAccountToDelete(null)
    } finally {
      setDeleting(false)
    }
  }

  function finishTokenGrant(amount, newBalance) {
    setAccounts((current) => current.map((record) => (
      record._id === studentForTokenGrant._id ? { ...record, tokenBalance: newBalance } : record
    )))
    setSuccessNotice(`${amount} tokens assigned to ${studentForTokenGrant.name}. New balance: ${newBalance} tokens.`)
    setStudentForTokenGrant(null)
  }

  function updateStudentBalance(studentId, tokenBalance) {
    setAccounts((current) => current.map((record) => (
      record._id === studentId ? { ...record, tokenBalance } : record
    )))
  }

  const columns = [
    {
      key: "account",
      label: account.label,
      render: (record) => (
        <div className="admin-account-record">
          <span className="admin-account-avatar" aria-hidden="true">{getInitials(record.name)}</span>
          <span className="admin-account-record-info">
            <strong>{record.name}</strong>
            <small>{record.email}</small>
          </span>
        </div>
      ),
    },
    ...(accountType === "user" ? [{
      key: "adminRole",
      label: "Admin role",
      render: (record) => (
        <span className="admin-account-status admin-account-status--verified">
          {record.adminRole?.name || "Role unavailable"}
        </span>
      ),
    }] : []),
    {
      key: "emailVerified",
      label: "Email verification",
      render: (record) => (
        <span className={`admin-account-status${record.emailVerified ? " admin-account-status--verified" : ""}`}>
          {record.emailVerified ? "Verified" : "Unverified"}
        </span>
      ),
    },
    ...(accountType === "student" ? [{
      key: "tokenBalance",
      label: "Remaining tokens",
      render: (record) => (
        <span className="admin-student-token-balance">
          {record.tokenBalance ?? 0} <small>tokens</small>
        </span>
      ),
    }] : []),
    { key: "createdAt", label: "Joined", render: (record) => formatDate(record.createdAt) },
    {
      key: "actions",
      label: "Actions",
      render: (record) => (
        <div className="admin-row-actions">
          <button type="button" onClick={() => { setSelectedAccount(record); setFormMode("view") }} aria-label={`View ${record.name}`}>
            View
          </button>
          {accountType === "student" && can("students.update") && (
            <button
              type="button"
              className="admin-row-action--token"
              onClick={() => {
                setError("")
                setSuccessNotice("")
                setStudentForTokenGrant(record)
              }}
              aria-label={`Assign tokens to ${record.name}`}
            >
              Assign tokens
            </button>
          )}
          {can(`${account.permission}.update`) && (
            <button type="button" onClick={() => { setSelectedAccount(record); setFormMode("edit") }} aria-label={`Edit ${record.name}`}>
              Edit
            </button>
          )}
          {can(`${account.permission}.delete`) && (
            <button
              type="button"
              className="admin-row-action--danger"
              onClick={() => setAccountToDelete(record)}
              aria-label={`Delete ${record.name}`}
            >
              Delete
            </button>
          )}
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title={account.plural}
        current={account.plural}
        description={`Search, view, and manage ${account.label.toLowerCase()} accounts on your learning platform.`}
        action={can(`${account.permission}.create`) && (
          <Link className="admin-button admin-button--primary" to={`${account.basePath}/new`}>
            <span aria-hidden="true">+</span> Create {account.label.toLowerCase()}
          </Link>
        )}
      />

      {(successNotice || location.state?.notice) && (
        <p className="admin-notice admin-notice--success" role="status">
          {successNotice || location.state.notice}
        </p>
      )}
      {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}

      <section className="admin-panel admin-account-list-panel">
        <FilterBar label={`${account.plural} search`}>
          <SearchBar
            value={query}
            onChange={handleSearch}
            placeholder={`Search ${lowerPlural} by name or email`}
            label={`Search ${lowerPlural}`}
          />
        </FilterBar>
        <DataTable
          columns={columns}
          rows={accounts}
          rowKey={(record) => record._id}
          loading={loading}
          emptyTitle={search ? `No matching ${lowerPlural}` : `No ${lowerPlural} yet`}
          emptyDescription={search
            ? "Try a different name or email address."
            : `Create a ${account.label.toLowerCase()} account to see it listed here.`}
          emptyAction={!search && can(`${account.permission}.create`) && (
            <Link className="admin-button admin-button--primary" to={`${account.basePath}/new`}>
              Create your first {account.label.toLowerCase()}
            </Link>
          )}
        />
        {!loading && (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            limit={pageSize}
            onPageChange={handlePageChange}
          />
        )}
      </section>
      {formMode && selectedAccount && (
        <AccountForm
          account={selectedAccount}
          accountLabel={account.label}
          mode={formMode}
          adminRoles={adminRoles}
          permissionGroups={permissionGroups}
          showAdminRole={accountType === "user"}
          isStudent={accountType === "student"}
          canManageStudentTokens={can("students.update")}
          canAssignStudentTests={can("testSeries.assignStudents")}
          onStudentBalanceChange={updateStudentBalance}
          onClose={closeForm}
          onSave={saveAccount}
        />
      )}
      {studentForTokenGrant && (
        <StudentTokenGrantModal
          student={studentForTokenGrant}
          onClose={() => setStudentForTokenGrant(null)}
          onGranted={finishTokenGrant}
        />
      )}
      <ConfirmDeleteModal
        title={accountToDelete?.name}
        message={`This permanently deletes the ${account.label.toLowerCase()} account. Accounts with linked test history cannot be deleted.`}
        busy={deleting}
        onCancel={() => !deleting && setAccountToDelete(null)}
        onConfirm={confirmDeleteAccount}
      />
    </>
  )
}

export default AccountListPage
