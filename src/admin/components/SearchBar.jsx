function SearchBar({ value, onChange, placeholder = "Search...", label = "Search records" }) {
  return (
    <label className="admin-search">
      <span className="admin-search-icon" aria-hidden="true">⌕</span>
      <input
        aria-label={label}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
      />
    </label>
  )
}

export default SearchBar
