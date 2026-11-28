import { useOutletContext } from "react-router-dom"

function formatMemberSince(value) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "long" }).format(new Date(value))
}

function StudentProfilePage() {
  const { user } = useOutletContext()

  return (
    <main className="student-content">
      <section className="student-welcome student-welcome--compact">
        <div>
          <span className="student-eyebrow">ACCOUNT</span>
          <h1>My profile</h1>
          <p>View the account details associated with your student login.</p>
        </div>
      </section>
      <section className="student-profile-card" aria-label="Profile details">
        <div className="student-profile-heading">
          <span className="student-avatar" aria-hidden="true">{user.name.slice(0, 1).toUpperCase()}</span>
          <div><h2>{user.name}</h2><p>Student account</p></div>
        </div>
        <dl>
          <div><dt>Full name</dt><dd>{user.name}</dd></div>
          <div><dt>Email address</dt><dd>{user.email}</dd></div>
          <div><dt>Account type</dt><dd>Student</dd></div>
          {user.createdAt && (
            <div>
              <dt>Member since</dt>
              <dd>{formatMemberSince(user.createdAt)}</dd>
            </div>
          )}
        </dl>
      </section>
    </main>
  )
}

export default StudentProfilePage
