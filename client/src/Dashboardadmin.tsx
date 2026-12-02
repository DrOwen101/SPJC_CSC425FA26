import { useState } from 'react'
import AdminLogin from './AdminLogin'
import FacultyAccounts from './FacultyAccounts'
import SectionManagement from './SectionManagement'
import SuccessReport from './SuccessReport'
import AttendanceConcerns from './AttendanceConcerns'
import { adminLogout, type AdminProfile } from './adminApi'

function Dashboardadmin() {
  const [admin, setAdmin] = useState<AdminProfile | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const refresh = () => setRefreshKey((key) => key + 1)

  async function signOut() {
    await adminLogout()
    setAdmin(null)
  }

  return (
    <main id="admin-dashboard" className="dashboard" aria-labelledby="admin-title" tabIndex={-1}>
      <header className="dashboard-header">
        <p className="eyebrow">Your administration workspace</p>
        <h1 id="admin-title">Admin Dashboard</h1>
        <p>Manage faculty access and course sections, and review attendance and student success.</p>
        {admin && (
          <p>Signed in as {admin.firstName} {admin.lastName}.{' '}
            <button type="button" onClick={signOut}>Sign out</button></p>
        )}
        <p className="demo-note">Course project preview. Fictional administrators, faculty, and students.</p>
      </header>

      <nav className="dashboard-nav" aria-label="Admin sections">
        <ul>
          <li><a href="#user-management">User Management</a></li>
          <li><a href="#course-management">Course Management</a></li>
          <li><a href="#reports">Reports</a></li>
          <li><a href="#admin-alerts">Alerts</a></li>
          <li><a href="#system-status">System Status</a></li>
        </ul>
      </nav>

      <div className="dashboard-grid">
        {!admin && <AdminLogin onSignedIn={setAdmin} />}
        {admin && (
          <>
            <FacultyAccounts refreshKey={refreshKey} onChanged={refresh} />
            <SectionManagement refreshKey={refreshKey} onChanged={refresh} />
            <SuccessReport refreshKey={refreshKey} />
            <AttendanceConcerns refreshKey={refreshKey} />
          </>
        )}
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