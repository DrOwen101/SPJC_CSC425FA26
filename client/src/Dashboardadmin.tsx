import { useEffect, useState } from 'react'
import './FacultyDashboard.css'
import './AdminDashboard.css'
import { errorMessage, getAuthToken } from './apiClient'
import { currentUser, type SignedInUser } from './facultyApi'
import { listAllSections, type AdminSection } from './adminApi'
import FacultySignIn from './FacultySignIn'
import UserManagement from './UserManagement'
import CourseManagement from './CourseManagement'
import EnrollmentManager from './EnrollmentManager'
import EnrollmentReport from './EnrollmentReport'

// This role component supplies content; App.css supplies the shared layout.
// Lab 13: the four admin cards only render for a signed-in admin account.
// That is the interface check. The server checks again on every request.
function Dashboardadmin() {
  const [user, setUser] = useState<SignedInUser | null>(null)
  const [sections, setSections] = useState<AdminSection[]>([])
  const [error, setError] = useState('')
  // Changes after any save so every card reloads the stored values.
  const [refreshKey, setRefreshKey] = useState(0)
  const refresh = () => setRefreshKey((key) => key + 1)

  // After a page refresh, check whether the saved sign-in token still works.
  useEffect(() => {
    if (!getAuthToken()) return
    currentUser().then(setUser).catch(() => setUser(null))
  }, [])

  // Load every section once an admin account signs in.
  useEffect(() => {
    if (user?.role !== 'admin') {
      setSections([])
      return
    }
    setError('')
    listAllSections().then(setSections).catch((requestError) => setError(errorMessage(requestError)))
  }, [user, refreshKey])

  const isAdmin = user?.role === 'admin'

  return (
    <main id="admin-dashboard" className="dashboard" aria-labelledby="admin-title" tabIndex={-1}>
      {/* One h1 names the page. Each card below has an h2 for heading navigation. */}
      <header className="dashboard-header">
        <p className="eyebrow">Your administration workspace</p>
        <h1 id="admin-title">Admin Dashboard</h1>
        <p>Manage accounts, sections, and enrollments, and review campus reports.</p>
        <p className="demo-note">Course project. All people and records are fictional.</p>
      </header>

      {/* Real anchor links work with keyboards and browser history.
          Each href matches a section ID; .dashboard-nav styles the link list. */}
      <nav className="dashboard-nav" aria-label="Admin sections">
        <ul>
          <li><a href="#admin-sign-in">Sign in</a></li>
          <li><a href="#user-management">User Management</a></li>
          <li><a href="#course-management">Course Management</a></li>
          <li><a href="#enrollment-management">Enrollments</a></li>
          <li><a href="#reports">Reports</a></li>
          <li><a href="#admin-alerts">Alerts</a></li>
          <li><a href="#system-status">System Status</a></li>
        </ul>
      </nav>

      <div className="dashboard-grid">
        <FacultySignIn user={user} onChange={setUser} prefix="admin" accountLabel="Admin" />

        {user && !isAdmin && (
          <p className="faculty-error faculty-wide" role="alert">
            You are signed in as {user.name} ({user.role}). Admin features need an admin account.
          </p>
        )}
        {error && <p className="faculty-error faculty-wide" role="alert">{error}</p>}

        {isAdmin && user && (
          <>
            <UserManagement currentUserId={user.id} />
            <CourseManagement sections={sections} onSaved={refresh} />
            <EnrollmentManager sections={sections} refreshKey={refreshKey} onSaved={refresh} />
            <EnrollmentReport refreshKey={refreshKey} />
          </>
        )}

        <section id="admin-alerts" className="dashboard-card" aria-labelledby="admin-alerts-heading" tabIndex={-1}>
          <h2 id="admin-alerts-heading">Alerts</h2>
          <p className="status-label">Live alerts unavailable</p>
          <p>Administrative requests, important deadlines, and campus announcements will appear here when notifications are connected.</p>
        </section>
        <section id="system-status" className="dashboard-card" aria-labelledby="system-status-heading" tabIndex={-1}>
          <h2 id="system-status-heading">System Status</h2>
          <p className="status-label">Status unknown · monitoring not connected</p>
          <p>Service availability and maintenance notices will appear here. This page does not currently check system health.</p>
        </section>
      </div>
    </main>
  )
}

export default Dashboardadmin
