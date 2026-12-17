function FilterBar({ children, label = "Record search", className = "" }) {
  return (
    <section className={`admin-filter-bar${className ? ` ${className}` : ""}`} aria-label={label}>
      <div className="admin-filter-controls">{children}</div>
    </section>
  )
}

export default FilterBar
