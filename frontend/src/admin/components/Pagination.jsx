function Pagination({ page, totalPages, total, limit, onPageChange }) {
  if (total === 0) return null

  const firstRecord = (page - 1) * limit + 1
  const lastRecord = Math.min(page * limit, total)
  return (
    <div className="admin-pagination">
      <span>Showing {firstRecord}–{lastRecord} of {total}</span>
      <div>
        <button
          className="admin-button admin-button--subtle"
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Previous
        </button>
        <span className="admin-page-number">Page {page} of {Math.max(totalPages, 1)}</span>
        <button
          className="admin-button admin-button--subtle"
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  )
}

export default Pagination
