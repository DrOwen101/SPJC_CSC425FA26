import { useState, type FormEvent } from 'react'
import axios from 'axios'
import AdminAlerts from './AdminAlerts'
import AdminAttendanceReport from './AdminAttendanceReport'
import AdminStudentDirectory from './AdminStudentDirectory'

const api = axios.create({
  baseURL: (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(/\/+$/, ''),
  timeout: 10000,
})

type AdminCredentials = {
  username: string
  password: string
}

type SystemStatus = {
  api: string
  database: string
  studentDirectory: string
  attendanceReport: string
  checkedAt: string
}

function getErrorMessage(error: unknown, fallback: string) {
  if (axios.isAxiosError<{ error?: string }>(error)) {
    return error.response?.data?.error || fallback
  }
  return fallback
}

function AdminSystemStatus({ auth }: { auth: AdminCredentials }) {
  const [status, setStatus] = useState<SystemStatus | null>(null)
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState('')

  async function checkSystemStatus() {
    setChecking(true)
    setStatus(null)
    setError('')

    try {
      const { data } = await api.get<SystemStatus>('/api/admin/system-status', { auth })
      setStatus(data)
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Unable to load system status. Check that the API is running.'))
    } finally {
      setChecking(false)
    }
  }

  return (
    <section
      id="system-status"
      className="dashboard-card"
      aria-labelledby="system-status-heading"
      tabIndex={-1}
    >
      <h2 id="system-status-heading">System Status</h2>
      <button type="button" onClick={checkSystemStatus} disabled={checking}>
        {checking ? 'Checking…' : 'Check system status'}
      </button>
      {error && <p role="alert">{error}</p>}
      <div aria-live="polite" aria-atomic="true">
        {status && (
          <ul className="detail-list">
            <li><strong>API:</strong> {status.api}</li>
            <li><strong>PostgreSQL:</strong> {status.database}</li>
            <li><strong>Student directory tables:</strong> {status.studentDirectory}</li>
            <li><strong>Attendance report tables:</strong> {status.attendanceReport}</li>
            <li>
              <strong>Checked:</strong>{' '}
              <time dateTime={status.checkedAt}>
                {new Date(status.checkedAt).toLocaleString()}
              </time>
            </li>
          </ul>
        )}
      </div>
    </section>
  )
}

function Dashboardadmin() {
  const [password, setPassword] = useState('')
  const [credentials, setCredentials] = useState<AdminCredentials | null>(null)
  const [signingIn, setSigningIn] = useState(false)
  const [error, setError] = useState('')

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSigningIn(true)

    const auth = { username: 'admin', password }

    try {
      await api.get('/api/admin/session', { auth })
      setCredentials(auth)
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Unable to sign in. Check that the API is running.'))
    } finally {
      setPassword('')
      setSigningIn(false)
    }
  }

  function signOut() {
    setCredentials(null)
    setPassword('')
    setError('')
    window.location.hash = 'admin-dashboard'
  }

  return (
    <main
      id="admin-dashboard"
      className="dashboard"
      aria-labelledby="admin-title"
      tabIndex={-1}
    >
      <header className="dashboard-header">
        <h1 id="admin-title">Admin Dashboard</h1>
        {credentials && (
          <button type="button" onClick={signOut}>Sign out</button>
        )}
      </header>

      {credentials ? (
        <>
          <nav className="dashboard-nav" aria-label="Admin sections">
            <ul>
              <li><a href="#user-management">Student Directory</a></li>
              <li><a href="#reports">Attendance Report</a></li>
              <li><a href="#admin-alerts">Admin Alerts</a></li>
              <li><a href="#system-status">System Status</a></li>
            </ul>
          </nav>

          <div className="dashboard-grid">
            <AdminStudentDirectory api={api} auth={credentials} />
            <AdminAttendanceReport api={api} auth={credentials} />
            <AdminAlerts api={api} auth={credentials} />
            <AdminSystemStatus auth={credentials} />
          </div>
        </>
      ) : (
        <section className="dashboard-card" aria-labelledby="admin-sign-in-heading">
          <h2 id="admin-sign-in-heading">Admin sign-in</h2>
          <form onSubmit={signIn}>
            <label htmlFor="admin-password">Admin password</label>{' '}
            <input
              id="admin-password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value)
                setError('')
              }}
              required
              disabled={signingIn}
            />{' '}
            <button type="submit" disabled={signingIn}>
              {signingIn ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
          {error && <p role="alert">{error}</p>}
        </section>
      )}
    </main>
  )
}

export default Dashboardadmin