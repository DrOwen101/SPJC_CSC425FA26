// This role component supplies content; App.css supplies the shared layout.
import { useEffect, useState, type SubmitEvent } from 'react'
import axios from 'axios'
import AdminAlerts from './AdminAlerts'
import AdminEnrollmentOverview from './AdminEnrollmentOverview'
import AdminPerformanceReport from './AdminPerformanceReport'
import AdminUserManagement from './AdminUserManagement'
import { dashboardApi } from './dashboardApi'

type AuthState = 'checking' | 'signedOut' | 'signedIn' | 'unavailable'

function Dashboardadmin() {
  const [authState, setAuthState] = useState<AuthState>('checking')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [authMessage, setAuthMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    dashboardApi.get('/api/admin/session')
      .then(() => setAuthState('signedIn'))
      .catch((error: unknown) => {
        if (axios.isAxiosError(error) && error.response?.status === 401) {
          setAuthState('signedOut')
        } else {
          setAuthMessage('Could not contact the server. Check that the backend is running.')
          setAuthState('unavailable')
        }
      })
  }, [])

  async function handleLogin(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setIsSubmitting(true)
    setAuthMessage('')
    try {
      await dashboardApi.post('/api/admin/login', { username, password })
      setPassword('')
      setAuthState('signedIn')
    } catch (error) {
      if (axios.isAxiosError<{ error?: string }>(error)) {
        setAuthMessage(error.response?.data?.error || 'Could not sign in. Check the server connection.')
      } else {
        setAuthMessage('Could not sign in. Check the server connection.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleLogout() {
    setAuthMessage('')
    try {
      await dashboardApi.post('/api/admin/logout')
      setAuthState('signedOut')
    } catch {
      setAuthMessage('Could not sign out. Please try again.')
    }
  }

  return (
    <main id="admin-dashboard" className="dashboard" aria-labelledby="admin-title" tabIndex={-1}>
      <header className="dashboard-header">
        <p className="eyebrow">Your administration workspace</p>
        <h1 id="admin-title">Admin Dashboard</h1>
        <p>Manage campus records and send announcements.</p>
      </header>

      {authState !== 'signedIn' && (
        <section className="dashboard-card admin-login" aria-labelledby="admin-login-heading">
          <h2 id="admin-login-heading">Admin sign in</h2>
          {authState === 'checking' && <p role="status">Checking your admin session…</p>}
          {authState === 'unavailable' && <p role="alert">{authMessage}</p>}
          {authState === 'signedOut' && (
            <>
              <form className="admin-form" onSubmit={handleLogin}>
                <label htmlFor="admin-username">Username</label>
                <input
                  id="admin-username"
                  autoComplete="username"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  required
                />
                <label htmlFor="admin-password">Password</label>
                <input
                  id="admin-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
                <button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Signing in…' : 'Sign in'}
                </button>
              </form>
              <p className="faculty-login-note">Local demo credentials: admin / password</p>
              {authMessage && <p className="field-error" role="alert">{authMessage}</p>}
            </>
          )}
          {authState === 'unavailable' && (
            <button type="button" onClick={() => window.location.reload()}>Try again</button>
          )}
        </section>
      )}

      {authState === 'signedIn' && (
        <>
          <div className="admin-session-bar">
            <p>Signed in to the local admin account.</p>
            <button type="button" onClick={() => void handleLogout()}>Sign out</button>
          </div>
          {authMessage && <p className="field-error" role="alert">{authMessage}</p>}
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
            <AdminUserManagement />
            <AdminEnrollmentOverview />
            <AdminPerformanceReport />
            <AdminAlerts />
            <section id="system-status" className="dashboard-card" aria-labelledby="system-status-heading" tabIndex={-1}>
              <h2 id="system-status-heading">System Status</h2>
              <p className="status-label">Status unknown · monitoring not connected</p>
              <p>Service availability and maintenance notices will appear here. This page does not currently check system health.</p>
            </section>
          </div>
        </>
      )}
    </main>
  )
}

export default Dashboardadmin
