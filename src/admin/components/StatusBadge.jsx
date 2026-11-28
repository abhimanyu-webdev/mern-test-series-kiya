const statusNames = {
  active: "Active",
  inactive: "Inactive",
  draft: "Draft",
  published: "Active",
}

function StatusBadge({ status }) {
  const normalizedStatus = Object.hasOwn(statusNames, status) ? status : "inactive"
  return <span className={`admin-status-badge admin-status-badge--${normalizedStatus}`}>{statusNames[normalizedStatus]}</span>
}

export default StatusBadge
