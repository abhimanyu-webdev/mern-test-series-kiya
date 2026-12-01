import { Link } from "react-router-dom"

const tones = ["coral", "blue", "rose", "green"]

function formatDuration(minutes) {
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const remaining = minutes % 60
  return remaining ? `${hours} hr ${remaining} min` : `${hours} hr`
}

function PublicTestCard({ series, index = 0 }) {
  return (
    <article className="web-test-card">
      <Link
        className={`web-test-card-visual web-test-card-visual--${tones[index % tones.length]}`}
        to={`/test-series/${series._id}`}
        aria-label={`View ${series.title} details`}
      >
        <span className="web-test-type">{series.testType.replaceAll("_", " ")}</span>
        <span className="web-test-card-letter" aria-hidden="true">{series.title.slice(0, 1).toUpperCase()}</span>
        <strong>{series.title}</strong>
      </Link>
      <div className="web-test-card-body">
        <p className="web-test-card-location">
          <span aria-hidden="true">⌖</span>
          {series.country?.name || "All countries"}
        </p>
        <div className="web-test-tags">
          {series.grade?.name && <span>{series.grade.name}</span>}
          {series.curriculum?.name && <span>{series.curriculum.name}</span>}
          {series.subject?.name && <span>{series.subject.name}</span>}
          {series.topic?.name && <span>{series.topic.name}</span>}
        </div>
        <div className="web-test-card-facts">
          <span><span aria-hidden="true">◷</span> {formatDuration(series.durationMinutes)}</span>
          <span><span aria-hidden="true">☷</span> {series.totalQuestions} questions</span>
        </div>
        <Link className="web-test-card-link" to={`/test-series/${series._id}`}>
          View test details <span aria-hidden="true">→</span>
        </Link>
      </div>
    </article>
  )
}

export default PublicTestCard
