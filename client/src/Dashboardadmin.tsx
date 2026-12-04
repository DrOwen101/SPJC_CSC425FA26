import { useState, type FormEvent } from 'react'
import AdminAccountsCard from './AdminAccountsCard'
import AdminReportsCard from './AdminReportsCard'
import EnrollmentLookup from './enrollmentlookup'
import GradeEntryCard from './GradeEntryCard'
import TeachingScheduleCard from './TeachingScheduleCard'

function Dashboardadmin() {
  const [adminKey, setAdminKey] = useState('')
  const [keyInput, setKeyInput] = useState('')

  function unlockDashboard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAdminKey(keyInput.trim())
    setKeyInput('')
  }

  return (
    <main id="admin-dashboard" className="dashboard" aria-labelledby="admin-title" tabIndex={-1}>
      <header className="dashboard-header">
        <p className="eyebrow">Your administration workspace</p>
        <h1 id="admin-title">Admin Dashboard</h1>
        <p>Manage campus accounts and schedules, review enrollments, and audit submitted grades.</p>
      </header>

      {!adminKey ? (
        <section className="dashboard-card" aria-labelledby="admin-access-heading">
          <h2 id="admin-access-heading">Administrator access</h2>
          <p>Enter the server-configured administrator key to open protected tools.</p>
          <form className="gpa-form" onSubmit={unlockDashboard}>
            <label htmlFor="admin-key">Administrator key</label>
            <div className="gpa-entry-row">
              <input
                id="admin-key"
                type="password"
                autoComplete="current-password"
                value={keyInput}
                onChange={(event) => setKeyInput(event.target.value)}
                required
              />
              <button type="submit">Continue</button>
            </div>
          </form>
          <p className="field-help">Access is verified by the API on each protected request.</p>
        </section>
      ) : (
        <>
          <nav className="dashboard-nav" aria-label="Admin sections">
            <ul>
              <li><a href="#user-management">Account Directory</a></li>
              <li><a href="#teaching-schedule">Course Management</a></li>
              <li><a href="#reports">Reports</a></li>
              <li><a href="#enrollments-card">Enrollment Management</a></li>
              <li><a href="#grade-entry-card">Grade Audit</a></li>
            </ul>
          </nav>
          <div className="dashboard-grid">
            <AdminAccountsCard adminKey={adminKey} />
            <TeachingScheduleCard mode="admin" adminKey={adminKey} />
            <AdminReportsCard adminKey={adminKey} />
            <EnrollmentLookup mode="admin" adminKey={adminKey} />
            <GradeEntryCard id="grade-entry-card" mode="admin" adminKey={adminKey} />
          </div>
          <button type="button" className="calculate-button" onClick={() => setAdminKey('')}>
            Lock administrator workspace
          </button>
        </>
      )}
    </main>
  )
}

export default Dashboardadmin
