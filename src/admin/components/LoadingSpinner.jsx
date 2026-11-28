function LoadingSpinner({ label = "Loading..." }) {
  return (
    <div className="admin-loading" role="status" aria-live="polite">
      <span className="admin-spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  )
}

export default LoadingSpinner
