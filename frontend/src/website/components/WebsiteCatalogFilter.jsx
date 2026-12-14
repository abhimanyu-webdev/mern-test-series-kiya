import { useState } from "react"

const fields = [
  ["countryId", "Country", "countries"],
  ["gradeId", "Grade", "grades"],
  ["curriculumId", "Curriculum", "curriculums"],
  ["subjectId", "Subject", "subjects"],
  ["topicId", "Test topic", "topics"],
]

const dependentFields = {
  countryId: ["gradeId", "curriculumId", "subjectId", "topicId"],
  gradeId: ["curriculumId", "subjectId", "topicId"],
  curriculumId: ["subjectId", "topicId"],
  subjectId: ["topicId"],
}
const pluralLabels = { Country: "countries" }

function getOptions(field, categories, filters) {
  const options = categories[field] || []
  if (field === "grades" && filters.countryId) {
    return options.filter((item) => item.countryId === filters.countryId)
  }
  if (field === "curriculums" && filters.gradeId) {
    return options.filter((item) => item.gradeId === filters.gradeId)
  }
  if (field === "subjects" && filters.curriculumId) {
    return options.filter((item) => item.curriculumId === filters.curriculumId)
  }
  if (field === "topics" && filters.subjectId) {
    return options.filter((item) => item.subjectId === filters.subjectId)
  }
  return options
}

function WebsiteCatalogFilter({ categories, initialFilters = {}, lockedField = "", onSubmit, compact = false }) {
  const [filters, setFilters] = useState(initialFilters)

  function updateField(key, value) {
    setFilters((current) => {
      const updated = { ...current, [key]: value }
      for (const dependent of dependentFields[key] || []) updated[dependent] = ""
      return updated
    })
  }

  return (
    <form
      className={`web-filter-panel${compact ? " web-filter-panel--compact" : ""}`}
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit(filters)
      }}
    >
      <label className="web-filter-search">
        <span>Search test series</span>
        <input
          type="search"
          value={filters.search || ""}
          onChange={(event) => updateField("search", event.target.value)}
          placeholder="Search title, subject or topic"
          maxLength={100}
        />
      </label>
      {fields.map(([key, label, categoryKey]) => (
        <label className="web-filter-select" key={key}>
          <span>{label}</span>
          <select
            value={filters[key] || ""}
            onChange={(event) => updateField(key, event.target.value)}
            disabled={lockedField === key}
          >
            <option value="">All {pluralLabels[label] || `${label.toLowerCase()}s`}</option>
            {getOptions(categoryKey, categories, filters).map((item) => (
              <option value={item.id} key={item.id}>{item.displayName || item.name}</option>
            ))}
          </select>
        </label>
      ))}
      <button className="web-button web-filter-submit" type="submit">
        <span aria-hidden="true">⌕</span> Search
      </button>
    </form>
  )
}

export default WebsiteCatalogFilter
