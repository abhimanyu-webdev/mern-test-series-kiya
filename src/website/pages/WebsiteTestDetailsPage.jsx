import { Link, useParams } from "react-router-dom"
import usePublicCatalog from "../hooks/usePublicCatalog"

function formatDuration(minutes) {
  if (minutes < 60) return `${minutes} minutes`
  const hours = Math.floor(minutes / 60)
  const remaining = minutes % 60
  return remaining ? `${hours} hr ${remaining} min` : `${hours} hr`
}

function WebsiteTestDetailsPage() {
  const { id } = useParams()
  const { catalog, loading, error } = usePublicCatalog({ testSeriesId: id, limit: 1 })
  const series = catalog.testSeries[0]

  return (
    <div className="web-page">
      <section className="web-detail-hero web-detail-hero--test">
        <div className="web-container web-detail-hero-content">
          <nav className="web-breadcrumb web-breadcrumb--light" aria-label="Breadcrumb">
            <Link to="/">Home</Link><span aria-hidden="true">/</span>
            {series ? (
              <>
                <Link to={`/topics/${series.topic.id}`}>Test topics</Link><span aria-hidden="true">/</span>
                <span>{series.title}</span>
              </>
            ) : <span>Test details</span>}
          </nav>
          <span className="web-eyebrow">TEST SERIES DETAILS</span>
          {loading ? <h1>Loading test details...</h1> : <h1>{series?.title || "Test series unavailable"}</h1>}
          {series && <p>{series.description || "Review the test details below and sign in when you are ready to practice."}</p>}
        </div>
      </section>

      <div className="web-container web-test-detail-layout">
        {error && <p className="web-alert" role="alert">{error}</p>}
        {!loading && !series ? (
          <div className="web-empty-state">
            <h2>This test series is unavailable</h2>
            <p>It may have been unpublished or its availability period has ended.</p>
            <Link className="web-button" to="/">Browse available tests</Link>
          </div>
        ) : series ? (
          <>
            <article className="web-test-detail-card">
              <div className="web-test-detail-heading">
                <div>
                  <span className="web-eyebrow">{series.testType.replaceAll("_", " ")} · {series.difficulty}</span>
                  <h2>About this test</h2>
                </div>
                <span className="web-test-code">{series.code}</span>
              </div>
              <p>{series.description || "A focused practice test designed to help you check your understanding and build confidence."}</p>
              <div className="web-test-detail-path">
                <Link to={`/countries/${series.country.id}`}>{series.country.name}</Link>
                <span aria-hidden="true">›</span>
                <Link to={`/subjects/${series.subject.id}`}>{series.subject.name}</Link>
                <span aria-hidden="true">›</span>
                <Link to={`/topics/${series.topic.id}`}>{series.topic.name}</Link>
              </div>
              <dl className="web-test-detail-facts">
                <div><dt>Questions</dt><dd>{series.totalQuestions}</dd></div>
                <div><dt>Maximum marks</dt><dd>{series.totalMarks}</dd></div>
                <div><dt>Passing marks</dt><dd>{series.passingMarks}</dd></div>
                <div><dt>Duration</dt><dd>{formatDuration(series.durationMinutes)}</dd></div>
              </dl>
              <div className="web-test-detail-cta">
                <span>Ready to give it a try?</span>
                <p>Sign in or create an account to start this test and keep track of your attempts.</p>
                <div>
                  <Link className="web-button" to="/login" state={{ from: `/student/tests/${series._id}` }}>Log in to start <span aria-hidden="true">→</span></Link>
                  <Link className="web-button web-button--light" to="/register">Create account</Link>
                </div>
              </div>
            </article>
            <aside className="web-test-detail-aside">
              <span className="web-eyebrow">YOUR LEARNING PATH</span>
              <h2>{series.grade.name}</h2>
              <p>{series.curriculum.name} · {series.subject.name}</p>
              <Link className="web-text-link" to={`/subjects/${series.subject.id}`}>Explore this subject <span aria-hidden="true">→</span></Link>
              <Link className="web-text-link" to={`/countries/${series.country.id}`}>More tests in {series.country.name} <span aria-hidden="true">→</span></Link>
            </aside>
          </>
        ) : null}
      </div>
    </div>
  )
}

export default WebsiteTestDetailsPage
