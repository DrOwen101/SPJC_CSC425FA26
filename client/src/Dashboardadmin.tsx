// This role component supplies content; App.css supplies the shared layout.
import { useState, useEffect } from 'react'
import AllCourses from "./Courses"
import CourseRecords from "./CourseRecords"
import AllUsers from './UserManagement'

// Keep these examples separate from live records until a data source is connected.
function Dashboardadmin() {
  const [selection, setSelection] = useState<{ crn: number; requestKey: number }>()
  const [coursesRevision, setCoursesRevision] = useState(0)
  const [health, setHealth] = useState<{ status: string; database: string } | null>(null)
  const [unreachable, setUnreachable] = useState(false)

  useEffect(() => {
    let active = true

    async function checkHealth() {
      try {
        const response = await fetch('/api/health')
        const data = await response.json()

        if (active) {
          setHealth(data)
          setUnreachable(false)
        }
      } catch {
        if (active) setUnreachable(true)
      }
    }

    void checkHealth()
    const timer = window.setInterval(() => void checkHealth(), 30_000)

    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])
  
  function viewCourse(crn: number) {
    // Incrementing requestKey also reloads a student who is selected again.
    setSelection((previous) => ({
      crn,
      requestKey: (previous?.requestKey ?? 0) + 1,
    }))
  }

  function refreshCourses() {
    setCoursesRevision((revision) => revision + 1)
  }

  let statusLabel = 'Checking status…'
  let statusDescription = 'Contacting the backend and database.'

  if (unreachable) {
    statusLabel = 'Unable to reach backend'
    statusDescription = 'The health check request failed. Check that the backend is running.'
  } else if (health) {
    if (health.status === 'ok' && health.database === 'connected') {
      statusLabel = 'Operational'
      statusDescription = 'The backend and database are responding.'
    } else {
      statusLabel = 'Degraded'
      statusDescription = 'The backend responded, but the database health check failed.'
    }
  }

  return (
    <main id="admin-dashboard" className="dashboard" aria-labelledby="admin-title" tabIndex={-1}>
      {/* One h1 names the page. Each card below has an h2 for heading navigation. */}
      <header className="dashboard-header">
        <p className="eyebrow">Your administration workspace</p>
        <h1 id="admin-title">Admin Dashboard</h1>
        <p>Find campus management information and review operational updates.</p>
        <p className="demo-note">Course project preview. Live records and management actions are not connected yet.</p>
      </header>

      {/* Real anchor links work with keyboards and browser history.
          Each href matches a section ID; .dashboard-nav styles the link list. */}
      <nav className="dashboard-nav" aria-label="Admin sections">
        <ul>
            <li><a href="#user-management">User Management</a></li>
            <li><a href="#course-management">Course Management</a></li>
            <li><a href="#reports">Reports</a></li>
            <li><a href="#admin-alerts">Alerts</a></li>
            <li><a href="#system-status">System Status</a></li>
        </ul>
      </nav>

      {/* className="dashboard-grid" connects to .dashboard-grid in App.css.
          Each named section is a card. tabIndex=-1 permits anchor focus without
          adding every card to the Tab sequence; links remain the normal stops. */}
      <div className="dashboard-grid">
        <AllCourses id="all-courses" refreshKey={coursesRevision}
                  onSelect={viewCourse} />
        <CourseRecords id="student-records" selection={selection}
                  onChange={refreshCourses} />
        <AllUsers id="user-management" refreshKey={coursesRevision} />
        <section id="reports" className="dashboard-card" aria-labelledby="reports-heading" tabIndex={-1}>
          <h2 id="reports-heading">Reports</h2>
          <p className="status-label">Reports unavailable</p>
          <p>Campus summaries will appear here when reporting data is connected.</p>
          <ul className="detail-list">
            <li>Enrollment by course and term</li>
            <li>Attendance and academic outcomes</li>
          </ul>
        </section>
        <section id="admin-alerts" className="dashboard-card" aria-labelledby="admin-alerts-heading" tabIndex={-1}>
          <h2 id="admin-alerts-heading">Alerts</h2>
          <p className="status-label">Live alerts unavailable</p>
          <p>Administrative requests, important deadlines, and campus announcements will appear here when notifications are connected.</p>
        </section>
        <section id="system-status" className="dashboard-card" aria-labelledby="system-status-heading" tabIndex={-1}>
          <h2 id="system-status-heading">System Status</h2>
          <p className="status-label">{statusLabel}</p>
          <p>{statusDescription}</p>
        </section>
      </div>
    </main>
  )
}

export default Dashboardadmin
