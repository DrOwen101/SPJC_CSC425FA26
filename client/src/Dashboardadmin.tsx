import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'

import {
  loginAdmin,
  logoutAdmin,
  checkAdminSession,
  getAdminSummary,
  getAdminStudents,
  getAdminCourses,
  getAdminReports,
  getAdminSystemHealth,
} from './adminApi'

import type {
  AdminSummary,
  AdminStudent,
  AdminCourse,
  AdminReport,
} from './adminApi'

function Dashboardadmin() {
  // Authentication state
  const [authenticated, setAuthenticated] = useState(false)
  const [checkingSession, setCheckingSession] = useState(true)
  const [token, setToken] = useState('')

  // Dashboard data
  const [summary, setSummary] = useState<AdminSummary | null>(null)
  const [students, setStudents] = useState<AdminStudent[]>([])
  const [courses, setCourses] = useState<AdminCourse[]>([])
  const [reports, setReports] = useState<AdminReport[]>([])

  // UI state
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [systemStatus, setSystemStatus] = useState('Not checked')
  const [databaseStatus, setDatabaseStatus] = useState('Not checked')
  const [courseSearch, setCourseSearch] = useState('')
  const [reportSearch, setReportSearch] = useState('')

  // Check existing session when the page opens
  useEffect(() => {
    async function verifySession() {
      const valid = await checkAdminSession()
      setAuthenticated(valid)
      setCheckingSession(false)
    }

    void verifySession()
  }, [])

  // Retrieve dashboard information
  async function loadDashboard() {
    setLoading(true)
    setError('')

    try {
      const [
        summaryData,
        studentData,
        courseData,
        reportData,
      ] = await Promise.all([
        getAdminSummary(),
        getAdminStudents(),
        getAdminCourses(),
        getAdminReports(),
      ])

      setSummary(summaryData)
      setStudents(studentData)
      setCourses(courseData)
      setReports(reportData)

    } catch {
      setError('Unable to retrieve dashboard data. Check your session and backend.')
    } finally {
      setLoading(false)
    }
  }

  // Check system health
  async function checkSystemHealth() {
    try {
      const health = await getAdminSystemHealth()

      setSystemStatus(
        health.status === 'ok' ? 'Operational' : 'Error'
      )

      setDatabaseStatus(
        health.database === 'connected'
          ? 'Connected'
          : 'Disconnected'
      )

    } catch {
      setSystemStatus('Health check failed')
      setDatabaseStatus('Unavailable')
    }
  }

  // Load data after authentication
  useEffect(() => {
    if (authenticated) {
      void loadDashboard()
      void checkSystemHealth()
    }
  }, [authenticated])

  // Admin login
  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    setLoading(true)
    setError('')

    try {
      await loginAdmin(token.trim())
      setAuthenticated(true)
      setToken('')
    } catch {
      setError('Login failed. Check your Admin credential and backend.')
    } finally {
      setLoading(false)
    }
  }

  // Admin logout
  async function handleLogout() {
    try {
      await logoutAdmin()

      setAuthenticated(false)
      setSummary(null)
      setStudents([])
      setCourses([])
      setReports([])
      setSearch('')
      setCourseSearch('')
      setReportSearch('')
      setError('')
      setSystemStatus('Not checked')
      setDatabaseStatus('Not checked')

    } catch {
      setError('Unable to log out. Please try again.')
    }
  }

  // Filter student records
  const filteredStudents = students.filter((student) => {
    const query = search.trim().toLowerCase()

    const fullName =
      `${student.first_name} ${student.last_name}`.toLowerCase()

    return (
      String(student.student_id).includes(query) ||
      fullName.includes(query) ||
      student.email.toLowerCase().includes(query)
    )
  })

const filteredCourses = courses.filter((course) => {
  const query = courseSearch.trim().toLowerCase()

  return (
    course.course_code.toLowerCase().includes(query) ||
    String(course.student_count).includes(query)
  )
})

const filteredReports = reports.filter((report) => {
  const query = reportSearch.trim().toLowerCase()

  return (
    report.course_code.toLowerCase().includes(query) ||
    String(report.total_enrollments).includes(query) ||
    String(report.graded_enrollments).includes(query)
  )
})

  // Session verification screen
  if (checkingSession) {
    return (
      <main className="dashboard">
        <p>Checking administrator session...</p>
      </main>
    )
  }

  // Login screen
  if (!authenticated) {
    return (
      <main
        id="admin-dashboard"
        className="dashboard"
        aria-labelledby="admin-title"
      >
        <header className="dashboard-header">
          <p className="eyebrow">Administration</p>
          <h1 id="admin-title">Admin Dashboard</h1>
          <p>Administrator authentication is required.</p>
        </header>

        <section className="dashboard-card admin-login">
          <h2>Administrator Login</h2>

          <form onSubmit={handleLogin}>
            <label htmlFor="admin-token">
              Admin Access Token
            </label>

            <input
              id="admin-token"
              type="password"
              value={token}
              onChange={(event) => setToken(event.target.value)}
              placeholder="Enter your Admin token"
              required
            />

            <button
              type="submit"
              disabled={loading || !token.trim()}
            >
              {loading ? 'Signing in...' : 'Login'}
            </button>
          </form>

          {error && (
            <p className="admin-error" role="alert">
              {error}
            </p>
          )}
        </section>
      </main>
    )
  }

  // Authenticated Admin Dashboard
  return (
    <main
      id="admin-dashboard"
      className="dashboard"
      aria-labelledby="admin-title"
      tabIndex={-1}
    >
      <header className="dashboard-header">
        <p className="eyebrow">Administration</p>

        <h1 id="admin-title">Admin Dashboard</h1>

        <p>
          Manage student records, monitor course enrollments,
          review academic performance and system health.
        </p>

        <div className="admin-actions">
          <button
            onClick={() => {
              void loadDashboard()
              void checkSystemHealth()
            }}
            disabled={loading}
          >
            {loading ? 'Refreshing...' : 'Refresh Dashboard'}
          </button>

          <button onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      {error && (
        <p className="admin-error" role="alert">
          {error}
        </p>
      )}

      {/* Dashboard navigation */}
      <nav
        className="dashboard-nav"
        aria-label="Admin dashboard navigation"
      >
        <a href="#user-management">User Management</a>
        <a href="#course-management">Course Management</a>
        <a href="#reports">Reports</a>
        <a href="#admin-alerts">Alerts</a>
        <a href="#system-status">System Status</a>
      </nav>

      {/* Live summary statistics */}
      <section
        className="admin-summary-grid"
        aria-label="Administrative statistics"
      >
        <article className="admin-stat-card">
          <h3>Total Students</h3>
          <strong>{summary?.total_students ?? '—'}</strong>
        </article>

        <article className="admin-stat-card">
          <h3>Enrolled Courses</h3>
          <strong>{summary?.total_courses ?? '—'}</strong>
        </article>

        <article className="admin-stat-card">
          <h3>Total Enrollments</h3>
          <strong>{summary?.total_enrollments ?? '—'}</strong>
        </article>

        <article className="admin-stat-card">
          <h3>Advising Notes</h3>
          <strong>{summary?.total_advising_notes ?? '—'}</strong>
        </article>
      </section>

      <div className="dashboard-grid">

        {/* User Management */}
        <section
          id="user-management"
          className="dashboard-card admin-full-width"
        >
          <h2>User Management</h2>

          <p>Search student records stored in PostgreSQL.</p>

          <label htmlFor="student-search">
            Search students
          </label>

          <input
            id="student-search"
            className="admin-search"
            type="search"
            placeholder="Search by ID, name or email"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          <p>
            Showing {filteredStudents.length} of {students.length} students
          </p>

          <div className="admin-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Student ID</th>
                  <th>First Name</th>
                  <th>Last Name</th>
                  <th>Email</th>
                </tr>
              </thead>

              <tbody>
                {filteredStudents.map((student) => (
                  <tr key={student.student_id}>
                    <td>{student.student_id}</td>
                    <td>{student.first_name}</td>
                    <td>{student.last_name}</td>
                    <td>{student.email}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {!loading && filteredStudents.length === 0 && (
            <p>No matching student records available.</p>
          )}
        </section>

        {/* Course Management */}
        <section
          id="course-management"
          className="dashboard-card admin-full-width"
        >
          <h2>Course Management</h2>

          <p>Review courses and current enrollment counts.</p>
          <label htmlFor="course-search">Search courses</label>

<input
  id="course-search"
  className="admin-search"
  type="search"
  placeholder="Search by course code or enrollments"
  value={courseSearch}
  onChange={(event) => setCourseSearch(event.target.value)}
/>

<p>
  Showing {filteredCourses.length} of {courses.length} courses
</p>

          <div className="admin-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Course Code</th>
                  <th>Enrollments</th>
                </tr>
              </thead>

              <tbody>
                {filteredCourses.map((course) => (
                  <tr key={course.course_code}>
                    <td>{course.course_code}</td>
                    <td>{course.student_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {!loading && filteredCourses.length === 0 && (
  <p>No matching course records available.</p>
)}
          
        </section>

        {/* Academic Reports */}
        <section
          id="reports"
          className="dashboard-card admin-full-width"
        >
          <h2>Academic Reports</h2>

          <p>Review grade distributions across enrolled courses.</p>
          <label htmlFor="report-search">Search reports</label>

<input
  id="report-search"
  className="admin-search"
  type="search"
  placeholder="Search by course code or enrollment count"
  value={reportSearch}
  onChange={(event) => setReportSearch(event.target.value)}
/>

<p>
  Showing {filteredReports.length} of {reports.length} reports
</p>

          <div className="admin-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Course</th>
                  <th>Enrolled</th>
                  <th>Graded</th>
                  <th>A</th>
                  <th>B</th>
                  <th>C</th>
                  <th>D</th>
                  <th>F</th>
                </tr>
              </thead>

              <tbody>
                {filteredReports.map((report) => (
                  <tr key={report.course_code}>
                    <td>{report.course_code}</td>
                    <td>{report.total_enrollments}</td>
                    <td>{report.graded_enrollments}</td>
                    <td>{report.grade_a}</td>
                    <td>{report.grade_b}</td>
                    <td>{report.grade_c}</td>
                    <td>{report.grade_d}</td>
                    <td>{report.grade_f}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {!loading && filteredReports.length === 0 && (
  <p>No matching academic reports available.</p>
)}
          
        </section>

        {/* Administrative Alerts */}
        <section
          id="admin-alerts"
          className="dashboard-card"
        >
          <h2>Administrative Alerts</h2>

          {systemStatus === 'Operational' &&
          databaseStatus === 'Connected' &&
          !error ? (
            <p className="admin-success">
              No system health issues detected.
            </p>
          ) : (
            <p className="admin-error">
              Review system status and dashboard connectivity.
            </p>
          )}

          <p>
            Ungraded enrollments:{' '}
            {summary
              ? reports.reduce(
                  (total, report) =>
                    total +
                    report.total_enrollments -
                    report.graded_enrollments,
                  0
                )
              : '—'}
          </p>
        </section>

        {/* System Status */}
        <section
          id="system-status"
          className="dashboard-card"
        >
          <h2>System Status</h2>

          <p>
            <strong>Backend API:</strong> {systemStatus}
          </p>

          <p>
            <strong>PostgreSQL:</strong> {databaseStatus}
          </p>

          <p>
            <strong>Authentication:</strong> Admin session active
          </p>

          <button onClick={checkSystemHealth}>
            Check System Health
          </button>
        </section>

      </div>
    </main>
  )
}

export default Dashboardadmin