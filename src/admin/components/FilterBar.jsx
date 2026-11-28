function FilterBar({ children, label = "Record search" }) {
  return (
    <section className="admin-filter-bar" aria-label={label}>
      <div className="admin-filter-controls">{children}</div>
    </section>
  )
}

export default FilterBar
