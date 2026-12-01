import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import EmptyState from "../../components/EmptyState"
import LoadingSpinner from "../../components/LoadingSpinner"
import PageHeader from "../../components/PageHeader"
import { getAdminOverview } from "../../services/adminApi"

const statisticCards = [
  { key: "countries", label: "Countries", hint: "Academic regions", icon: "C" },
  { key: "grades", label: "Grades", hint: "Country-linked levels", icon: "G" },
  { key: "curriculums", label: "Curriculums", hint: "Grade-linked pathways", icon: "C" },
  { key: "subjects", label: "Subjects", hint: "Curriculum-linked topics", icon: "S" },
  { key: "testTopics", label: "Test topics", hint: "Subject-linked topics", icon: "T" },
  { key: "testSeries", label: "Test series", hint: "Assessments and exams", icon: "S" },
  { key: "questions", label: "Questions", hint: "Question bank", icon: "Q" },
  { key: "students", label: "Students", hint: "Registered learners", icon: "S" },
  { key: "tutors", label: "Tutors", hint: "Teaching accounts", icon: "T" },
  { key: "admins", label: "Administrators", hint: "Workspace admins", icon: "A" },
]

const hierarchySteps = [
  { key: "countries", label: "Country" },
  { key: "grades", label: "Grade" },
  { key: "curriculums", label: "Curriculum" },
  { key: "subjects", label: "Subject" },
  { key: "testTopics", label: "Test topic" },
  { key: "testSeries", label: "Test series" },
  { key: "questions", label: "Question bank" },
]

const testTypeNames = {
  practice_test: "Practice test",
  mock_test: "Mock test",
  assessment: "Assessment",
  exam: "Exam",
}

const questionTypeNames = {
  single_choice: "Single choice",
  multiple_choice: "Multiple choice",
  true_false: "True / False",
  fill_blanks: "Fill in the blanks",
  short_answer: "Short answer",
  long_answer: "Long answer",
}

function AdminDashboard() {
  const [counts, setCounts] = useState(null)
  const [recentTestSeries, setRecentTestSeries] = useState([])
  const [recentQuestions, setRecentQuestions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    let active = true
    getAdminOverview()
      .then(({ data }) => {
        if (active) {
          setCounts(data.data.counts)
          setRecentTestSeries(data.data.recentTestSeries)
          setRecentQuestions(data.data.recentQuestions)
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || "Dashboard data could not be loaded.")
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  if (loading) return <LoadingSpinner label="Loading dashboard data..." />
  if (error) {
    return (
      <div className="admin-notice admin-notice--error" role="alert">
        {error}
        <button className="admin-button admin-button--subtle" type="button" onClick={() => window.location.reload()}>
          Try again
        </button>
      </div>
    )
  }

  let nextAction
  if (counts.countries === 0) {
    nextAction = {
      title: "Set up your first country",
      description: "Countries are the top level of the academic hierarchy. Grades will link to a country.",
      label: "Manage countries",
      to: "/admin/countries",
    }
  } else if (counts.grades === 0) {
    nextAction = {
      title: "Create your first grade",
      description: "Grades belong to a country. Add the levels your learners use next.",
      label: "Manage grades",
      to: "/admin/grades",
    }
  } else if (counts.curriculums === 0) {
    nextAction = {
      title: "Add your first curriculum",
      description: "Curriculums are linked to a grade within a country. Add the learning pathways your learners follow.",
      label: "Manage curriculums",
      to: "/admin/curriculums",
    }
  } else if (counts.subjects === 0) {
    nextAction = {
      title: "Add your first subject",
      description: "Subjects belong to a curriculum. Add the learning areas covered by your learners.",
      label: "Manage subjects",
      to: "/admin/subjects",
    }
  } else if (counts.testTopics === 0) {
    nextAction = {
      title: "Add your first test topic",
      description: "Test topics organize the subject content that your test series will cover.",
      label: "Manage test topics",
      to: "/admin/topics",
    }
  } else if (counts.testSeries === 0) {
    nextAction = {
      title: "Create your first test series",
      description: "Create a draft under a topic, then add questions before publishing.",
      label: "Manage test series",
      to: "/admin/test-series",
    }
  } else if (counts.questions === 0) {
    nextAction = {
      title: "Add your first question",
      description: "Build the question bank for your test series before publishing it.",
      label: "Manage questions",
      to: "/admin/questions",
    }
  } else {
    nextAction = {
      title: "Review your question bank",
      description: "Update question content or continue improving your test-series catalog.",
      label: "Manage questions",
      to: "/admin/questions",
    }
  }

  return (
    <div className="admin-dashboard">
      <PageHeader
        title="Dashboard"
        description="Your learning platform, at a glance."
        current="Dashboard"
      />

      <section className="admin-stats" aria-label="Platform statistics">
        {statisticCards.map((card) => (
          <article className="admin-stat-card" key={card.key}>
            <span className="admin-stat-icon" aria-hidden="true">{card.icon}</span>
            <span className="admin-stat-label">{card.label}</span>
            <strong>{counts[card.key].toLocaleString()}</strong>
            <small>{card.hint}</small>
          </article>
        ))}
      </section>

      <section className="admin-dashboard-grid">
        <article className="admin-panel admin-hierarchy-panel">
          <div className="admin-panel-heading">
            <div>
              <h2>Academic hierarchy</h2>
              <p>Follow the learning structure from foundation to assessment.</p>
            </div>
          </div>
          <ol className="admin-hierarchy">
            {hierarchySteps.map((step, index) => {
              const count = counts[step.key]
              return (
                <li
                  className={`admin-hierarchy-step${count > 0 ? " admin-hierarchy-step--ready" : ""}`}
                  key={step.key}
                >
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <strong>{step.label}</strong>
                  <small>{count > 0 ? `${count.toLocaleString()} added` : "Not started"}</small>
                </li>
              )
            })}
          </ol>
        </article>

        <article className="admin-panel admin-quick-actions">
          <div className="admin-panel-heading">
            <div>
              <h2>Quick actions</h2>
              <p>Start organizing your test-series catalog.</p>
            </div>
          </div>
          <EmptyState
            title={nextAction.title}
            description={nextAction.description}
            action={(
              <Link className="admin-button admin-button--primary" to={nextAction.to}>
                {nextAction.label}
              </Link>
            )}
          />
        </article>
      </section>

      <section className="admin-dashboard-grid admin-recent-grid">
        <article className="admin-panel">
          <div className="admin-panel-heading">
            <div><h2>Recent test series</h2><p>Latest test series added to the catalog.</p></div>
            <Link to="/admin/test-series">View all</Link>
          </div>
          {recentTestSeries.length ? (
            <ul className="admin-recent-list">
              {recentTestSeries.map((record) => (
                <li key={record._id}>
                  <span><strong>{record.title}</strong><small>{record.code} · {testTypeNames[record.testType]}</small></span>
                  <small className="admin-dashboard-pill">{record.status}</small>
                </li>
              ))}
            </ul>
          ) : <EmptyState title="No test series yet" description="Create a draft to start building an assessment." />}
        </article>
        <article className="admin-panel">
          <div className="admin-panel-heading">
            <div><h2>Recently added questions</h2><p>Latest questions across your test series.</p></div>
            <Link to="/admin/questions">View all</Link>
          </div>
          {recentQuestions.length ? (
            <ul className="admin-recent-list">
              {recentQuestions.map((question) => (
                <li key={question._id}>
                  <span><strong>{question.questionText}</strong><small>{questionTypeNames[question.questionType]} · {question.testSeries?.title || "Test series unavailable"}</small></span>
                  <small className="admin-dashboard-pill">{question.difficulty}</small>
                </li>
              ))}
            </ul>
          ) : <EmptyState title="No questions yet" description="Add questions to your test series question bank." />}
        </article>
      </section>
    </div>
  )
}

export default AdminDashboard
