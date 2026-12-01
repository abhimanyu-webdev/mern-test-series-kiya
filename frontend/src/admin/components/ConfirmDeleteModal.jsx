function ConfirmDeleteModal({ title, message, busy, onCancel, onConfirm }) {
  if (!title) return null

  return (
    <div className="admin-modal-backdrop" onMouseDown={onCancel}>
      <section
        className="admin-modal admin-modal--compact"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-delete-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="admin-modal-icon admin-modal-icon--danger" aria-hidden="true">!</div>
        <h2 id="admin-delete-title">Delete {title}?</h2>
        <p>{message}</p>
        <div className="admin-modal-actions">
          <button className="admin-button admin-button--subtle" type="button" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button className="admin-button admin-button--danger" type="button" onClick={onConfirm} disabled={busy}>
            {busy ? "Deleting..." : "Delete"}
          </button>
        </div>
      </section>
    </div>
  )
}

export default ConfirmDeleteModal
