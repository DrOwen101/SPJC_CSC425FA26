import { useState } from 'react'
import AdminLogin from './AdminLogin'
import AdminCourseManagement from './AdminCourseManagement'
import AdminAlerts from './AdminAlerts'
import AdminUserManagement from './AdminUserManagement'
import AdminReports from './AdminReports'
import StudentLookup from './StudentLookup'

// This role component supplies content; App.css supplies the shared layout.
// Keep these examples separate from live records until a data source is connected.
function Dashboardadmin() {
  const [loggedIn, setLoggedIn] = useState(false)

  if(!loggedIn) {
return <AdminLogin onLogin={() => setLoggedIn(true)} />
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
        <AdminUserManagement />
        <StudentLookup facultyMode />
        <AdminCourseManagement />
        <AdminReports />
        <AdminAlerts />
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
