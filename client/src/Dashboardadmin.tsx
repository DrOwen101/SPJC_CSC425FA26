import { useCallback, useEffect, useMemo, useRef, useState, type SubmitEvent } from 'react'
import axios from 'axios'

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL
  || `${window.location.protocol}//${window.location.hostname}:3000`).replace(/\/$/, '')
const adminSessionKey = 'spjc-admin-session'

type FacultyAccount = {
  id: number
  username: string
  firstName: string
  lastName: string
  email: string
  department: string
  title: string
  isActive: boolean
  createdAt: string
}

type FacultyForm = {
  username: string
  password: string
  firstName: string
  lastName: string
  email: string
  department: string
  title: string
}

type CourseSection = {
  id: number
  courseCode: string
  courseTitle: string
  section: string
  meetingDay: string
  meetingTime: string
  location: string
  facultyName: string
}

type CourseForm = Omit<CourseSection, 'id'>

type AttendanceReport = {
  summary: {
    totalRecords: number
    students: number
    present: number
    absent: number
    late: number
    presentRate: number
  }
  dailyTrend: Array<{
    date: string
    total: number
    present: number
    absent: number
    late: number
  }>
  students: Array<{
    studentID: string
    student: string
    total: number
    present: number
    absent: number
    late: number
    presentRate: number
  }>
}

type AuditEntry = {
  id: number
  adminUsername: string
  action: string
  entityType: string
  entityId: string | null
  details: Record<string, unknown>
  createdAt: string
}

const emptyFacultyForm: FacultyForm = {
  username: '',
  password: '',
  firstName: '',
  lastName: '',
  email: '',
  department: '',
  title: '',
}

const emptyCourseForm: CourseForm = {
  courseCode: '',
  courseTitle: '',
  section: '',
  meetingDay: '',
  meetingTime: '',
  location: '',
  facultyName: '',
}

function localDateValue(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function initialAttendanceRange() {
  const end = new Date()
  const start = new Date(end)
  start.setDate(start.getDate() - 30)
  return { startDate: localDateValue(start), endDate: localDateValue(end) }
}

function requestErrorMessage(error: unknown, fallback: string) {
  return axios.isAxiosError(error)
    ? error.response?.data?.message || fallback
    : fallback
}

function Dashboardadmin() {
  const [sessionToken, setSessionToken] = useState(() => sessionStorage.getItem(adminSessionKey) || '')
  const [loginForm, setLoginForm] = useState({ username: '', password: '' })
  const [faculty, setFaculty] = useState<FacultyAccount[]>([])
  const [facultyForm, setFacultyForm] = useState<FacultyForm>(emptyFacultyForm)
  const [editingFacultyId, setEditingFacultyId] = useState<number | null>(null)
  const [courses, setCourses] = useState<CourseSection[]>([])
  const [courseForm, setCourseForm] = useState<CourseForm>(emptyCourseForm)
  const [editingCourseId, setEditingCourseId] = useState<number | null>(null)
  const [attendanceRange, setAttendanceRange] = useState(initialAttendanceRange)
  const [attendance, setAttendance] = useState<AttendanceReport | null>(null)
  const [auditLog, setAuditLog] = useState<AuditEntry[]>([])
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isLoggingIn, setIsLoggingIn] = useState(false)
  const adminHeaders = useMemo(
    () => ({ Authorization: `Bearer ${sessionToken}` }),
    [sessionToken],
  )
  const courseFormRef = useRef<HTMLFormElement>(null)
  const attendanceRangeRef = useRef(attendanceRange)

  useEffect(() => {
    attendanceRangeRef.current = attendanceRange
  }, [attendanceRange])

  const showRequestError = useCallback((requestError: unknown, fallback: string) => {
    setError(requestErrorMessage(requestError, fallback))
    if (axios.isAxiosError(requestError)
      && (requestError.response?.status === 401 || requestError.response?.status === 403)) {
      sessionStorage.removeItem(adminSessionKey)
      setSessionToken('')
      setFaculty([])
      setCourses([])
      setAttendance(null)
      setAuditLog([])
    }
  }, [])

  const loadAdminData = useCallback(async () => {
    if (!sessionToken) return
    setError('')
    setIsLoading(true)
    try {
      const [facultyResult, courseResult, attendanceResult, auditResult] = await Promise.all([
        axios.get<FacultyAccount[]>(`${apiBaseUrl}/api/admin/faculty`, { headers: adminHeaders }),
        axios.get<CourseSection[]>(`${apiBaseUrl}/api/admin/courses`, { headers: adminHeaders }),
        axios.get<AttendanceReport>(`${apiBaseUrl}/api/admin/reports/attendance`, {
          headers: adminHeaders,
          params: attendanceRangeRef.current,
        }),
        axios.get<AuditEntry[]>(`${apiBaseUrl}/api/admin/audit-log`, { headers: adminHeaders }),
      ])
      setFaculty(facultyResult.data)
      setCourses(courseResult.data)
      setAttendance(attendanceResult.data)
      setAuditLog(auditResult.data)
    } catch (requestError) {
      showRequestError(requestError, 'Unable to load administrator records.')
    } finally {
      setIsLoading(false)
    }
  }, [adminHeaders, sessionToken, showRequestError])

  useEffect(() => {
    if (sessionToken) void loadAdminData()
  }, [loadAdminData, sessionToken])

  async function login(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsLoggingIn(true)
    try {
      const result = await axios.post<{ token: string }>(`${apiBaseUrl}/api/admin/login`, loginForm)
      sessionStorage.setItem(adminSessionKey, result.data.token)
      setSessionToken(result.data.token)
      setLoginForm({ username: '', password: '' })
      setSuccess('Administrator signed in.')
    } catch (requestError) {
      setError(requestErrorMessage(requestError, 'Unable to log in as administrator.'))
    } finally {
      setIsLoggingIn(false)
    }
  }

  async function logout() {
    setError('')
    try {
      await axios.post(`${apiBaseUrl}/api/admin/logout`, {}, { headers: adminHeaders })
    } catch (requestError) {
      setError(requestErrorMessage(requestError, 'Unable to end the administrator session.'))
    } finally {
      sessionStorage.removeItem(adminSessionKey)
      setSessionToken('')
      setFaculty([])
      setCourses([])
      setAttendance(null)
      setAuditLog([])
      setSuccess('')
    }
  }

  async function saveFaculty(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSuccess('')
    setIsSubmitting(true)
    try {
      if (editingFacultyId === null) {
        await axios.post(`${apiBaseUrl}/api/admin/faculty`, facultyForm, { headers: adminHeaders })
        setSuccess('Faculty account created.')
      } else {
        const { password, ...profile } = facultyForm
        await axios.patch(
          `${apiBaseUrl}/api/admin/faculty/${editingFacultyId}`,
          password ? { ...profile, password } : profile,
          { headers: adminHeaders },
        )
        setSuccess(password ? 'Faculty profile and password updated.' : 'Faculty profile updated.')
      }
      setFacultyForm(emptyFacultyForm)
      setEditingFacultyId(null)
      await loadAdminData()
    } catch (requestError) {
      showRequestError(requestError, 'Unable to save the faculty account.')
    } finally {
      setIsSubmitting(false)
    }
  }

  function editFaculty(account: FacultyAccount) {
    setEditingFacultyId(account.id)
    setFacultyForm({
      username: account.username,
      password: '',
      firstName: account.firstName,
      lastName: account.lastName,
      email: account.email,
      department: account.department,
      title: account.title,
    })
    setSuccess('')
    setError('')
  }

  async function toggleFaculty(account: FacultyAccount) {
    setError('')
    setSuccess('')
    try {
      await axios.patch(
        `${apiBaseUrl}/api/admin/faculty/${account.id}`,
        { isActive: !account.isActive },
        { headers: adminHeaders },
      )
      setSuccess(`${account.username} ${account.isActive ? 'deactivated' : 'reactivated'}.`)
      await loadAdminData()
    } catch (requestError) {
      showRequestError(requestError, 'Unable to update the faculty account status.')
    }
  }

  async function loadAttendance(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsLoading(true)
    try {
      const result = await axios.get<AttendanceReport>(
        `${apiBaseUrl}/api/admin/reports/attendance`,
        { headers: adminHeaders, params: attendanceRange },
      )
      setAttendance(result.data)
    } catch (requestError) {
      showRequestError(requestError, 'Unable to load attendance statistics.')
    } finally {
      setIsLoading(false)
    }
  }

  async function saveCourse(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSuccess('')
    setIsSubmitting(true)
    try {
      if (editingCourseId === null) {
        await axios.post(`${apiBaseUrl}/api/admin/courses`, courseForm, { headers: adminHeaders })
        setSuccess('Course section created.')
      } else {
        await axios.patch(
          `${apiBaseUrl}/api/admin/courses/${editingCourseId}`,
          courseForm,
          { headers: adminHeaders },
        )
        setSuccess('Course section updated.')
      }
      setCourseForm(emptyCourseForm)
      setEditingCourseId(null)
      await loadAdminData()
    } catch (requestError) {
      showRequestError(requestError, 'Unable to save the course section.')
    } finally {
      setIsSubmitting(false)
    }
  }

  function editCourse(course: CourseSection) {
    setEditingCourseId(course.id)
    setCourseForm({
      courseCode: course.courseCode,
      courseTitle: course.courseTitle,
      section: course.section,
      meetingDay: course.meetingDay,
      meetingTime: course.meetingTime,
      location: course.location,
      facultyName: course.facultyName,
    })
    setError('')
    setSuccess('')
    courseFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  async function deleteCourse(course: CourseSection) {
    if (!window.confirm(`Delete ${course.courseCode} ${course.section}?`)) return
    setError('')
    setSuccess('')
    try {
      await axios.delete(`${apiBaseUrl}/api/admin/courses/${course.id}`, { headers: adminHeaders })
      setSuccess(`${course.courseCode} ${course.section} deleted.`)
      await loadAdminData()
    } catch (requestError) {
      showRequestError(requestError, 'Unable to delete the course section.')
    }
  }

  return (
    <main id="admin-dashboard" className="dashboard" aria-labelledby="admin-title" tabIndex={-1}>
      <header className="dashboard-header">
        <p className="eyebrow">Administrator workspace</p>
        <h1 id="admin-title">Admin Dashboard</h1>
        <p>Manage faculty accounts and course sections, review attendance patterns, and audit changes.</p>
      </header>

      {error && <p className="field-error" role="alert">{error}</p>}
      {success && <p className="status-label" role="status">{success}</p>}

      {!sessionToken ? (
        <section className="dashboard-card" aria-labelledby="admin-login-heading">
          <h2 id="admin-login-heading">Administrator login</h2>
          <p>Sign in with the administrator account configured for this application.</p>
          <form className="gpa-form" onSubmit={login}>
            <label htmlFor="admin-username">Username</label>
            <input
              id="admin-username"
              autoComplete="username"
              value={loginForm.username}
              onChange={(event) => setLoginForm({ ...loginForm, username: event.target.value })}
              required
            />
            <label htmlFor="admin-password">Password</label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              value={loginForm.password}
              onChange={(event) => setLoginForm({ ...loginForm, password: event.target.value })}
              required
            />
            <button className="calculate-button" type="submit" disabled={isLoggingIn}>
              {isLoggingIn ? 'Signing in…' : 'Log in'}
            </button>
          </form>
        </section>
      ) : (
        <>
          <button type="button" className="calculate-button faculty-logout-button" onClick={logout}>
            Log out
          </button>
          <nav className="dashboard-nav" aria-label="Admin sections">
            <ul>
              <li><a href="#user-management">Faculty</a></li>
              <li><a href="#reports">Attendance</a></li>
              <li><a href="#course-management">Courses</a></li>
              <li><a href="#admin-audit-log">Audit log</a></li>
            </ul>
          </nav>

          {isLoading && <p role="status">Refreshing administrator records…</p>}
          <div className="dashboard-grid">
            <section id="user-management" className="dashboard-card" aria-labelledby="faculty-heading" tabIndex={-1}>
              <h2 id="faculty-heading">Faculty account management</h2>
              <p>Create professor profiles, manage usernames, reset passwords, and deactivate access.</p>
              <form className="gpa-form" onSubmit={saveFaculty}>
                <label htmlFor="faculty-username">Username</label>
                <input
                  id="faculty-username"
                  autoComplete="off"
                  value={facultyForm.username}
                  onChange={(event) => setFacultyForm({ ...facultyForm, username: event.target.value })}
                  minLength={3}
                  maxLength={32}
                  pattern="[a-zA-Z0-9._-]{3,32}"
                  required
                />
                <label htmlFor="faculty-first-name">First name</label>
                <input id="faculty-first-name" value={facultyForm.firstName} onChange={(event) => setFacultyForm({ ...facultyForm, firstName: event.target.value })} maxLength={80} required />
                <label htmlFor="faculty-last-name">Last name</label>
                <input id="faculty-last-name" value={facultyForm.lastName} onChange={(event) => setFacultyForm({ ...facultyForm, lastName: event.target.value })} maxLength={80} required />
                <label htmlFor="faculty-email">Email</label>
                <input id="faculty-email" type="email" value={facultyForm.email} onChange={(event) => setFacultyForm({ ...facultyForm, email: event.target.value })} maxLength={160} />
                <label htmlFor="faculty-department">Department</label>
                <input id="faculty-department" value={facultyForm.department} onChange={(event) => setFacultyForm({ ...facultyForm, department: event.target.value })} maxLength={120} required />
                <label htmlFor="faculty-title">Title</label>
                <input id="faculty-title" value={facultyForm.title} onChange={(event) => setFacultyForm({ ...facultyForm, title: event.target.value })} maxLength={120} required />
                <label htmlFor="faculty-password">
                  {editingFacultyId === null ? 'Temporary password' : 'Reset password (optional)'}
                </label>
                <input
                  id="faculty-password"
                  type="password"
                  autoComplete="new-password"
                  value={facultyForm.password}
                  onChange={(event) => setFacultyForm({ ...facultyForm, password: event.target.value })}
                  required={editingFacultyId === null}
                />
                <button className="calculate-button" type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Saving…' : editingFacultyId === null ? 'Create faculty account' : 'Save faculty changes'}
                </button>
                {editingFacultyId !== null && (
                  <button
                    className="calculate-button admin-secondary-button"
                    type="button"
                    onClick={() => { setEditingFacultyId(null); setFacultyForm(emptyFacultyForm) }}
                  >
                    Cancel edit
                  </button>
                )}
              </form>
              <h3>Faculty directory</h3>
              {faculty.length === 0 ? <p>No faculty accounts are registered.</p> : (
                <ul className="admin-record-list">
                  {faculty.map((account) => (
                    <li key={account.id}>
                      <strong>{account.firstName} {account.lastName}</strong> · {account.title || 'Faculty'} · {account.department || 'Unassigned'}
                      <br />Username: {account.username}{account.email ? ` · ${account.email}` : ''}
                      <br />Status: {account.isActive ? 'Active' : 'Inactive'}
                      <div className="admin-actions">
                        <button type="button" onClick={() => editFaculty(account)}>Edit</button>
                        <button type="button" onClick={() => void toggleFaculty(account)}>
                          {account.isActive ? 'Deactivate' : 'Reactivate'}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section id="reports" className="dashboard-card" aria-labelledby="attendance-heading" tabIndex={-1}>
              <h2 id="attendance-heading">Campus attendance statistics</h2>
              <p>Attendance is summarized from recorded student entries in the selected date range. Rates describe recorded entries, not scheduled class meetings.</p>
              <form className="gpa-form admin-date-filter" onSubmit={loadAttendance}>
                <label htmlFor="attendance-start">From</label>
                <input
                  id="attendance-start"
                  type="date"
                  value={attendanceRange.startDate}
                  onChange={(event) => setAttendanceRange({ ...attendanceRange, startDate: event.target.value })}
                  required
                />
                <label htmlFor="attendance-end">To</label>
                <input
                  id="attendance-end"
                  type="date"
                  value={attendanceRange.endDate}
                  onChange={(event) => setAttendanceRange({ ...attendanceRange, endDate: event.target.value })}
                  required
                />
                <button className="calculate-button" type="submit" disabled={isLoading}>Run report</button>
              </form>
              {attendance && (
                <>
                  <div className="admin-metrics">
                    <div><strong>{attendance.summary.totalRecords}</strong><span>Attendance records</span></div>
                    <div><strong>{attendance.summary.students}</strong><span>Students represented</span></div>
                    <div><strong>{attendance.summary.presentRate}%</strong><span>Present entries</span></div>
                    <div><strong>{attendance.summary.absent}</strong><span>Absences</span></div>
                    <div><strong>{attendance.summary.late}</strong><span>Late entries</span></div>
                  </div>
                  <h3>Daily trend</h3>
                  {attendance.dailyTrend.length === 0 ? <p>No attendance records in this range.</p> : (
                    <div className="admin-table-wrap">
                      <table className="admin-table">
                        <thead><tr><th>Date</th><th>Total</th><th>Present</th><th>Absent</th><th>Late</th></tr></thead>
                        <tbody>{attendance.dailyTrend.map((day) => (
                          <tr key={day.date}>
                            <td>{day.date}</td><td>{day.total}</td><td>{day.present}</td><td>{day.absent}</td><td>{day.late}</td>
                          </tr>
                        ))}</tbody>
                      </table>
                    </div>
                  )}
                  <h3>Students with highest absence counts</h3>
                  {attendance.students.length === 0 ? <p>No student attendance details to display.</p> : (
                    <div className="admin-table-wrap">
                      <table className="admin-table">
                        <thead><tr><th>Student</th><th>Records</th><th>Present</th><th>Absent</th><th>Late</th><th>Present rate</th></tr></thead>
                        <tbody>{attendance.students.map((student) => (
                          <tr key={student.studentID}>
                            <td>{student.student} ({student.studentID})</td>
                            <td>{student.total}</td><td>{student.present}</td><td>{student.absent}</td>
                            <td>{student.late}</td><td>{student.presentRate}%</td>
                          </tr>
                        ))}</tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </section>

            <section id="course-management" className="dashboard-card" aria-labelledby="courses-heading" tabIndex={-1}>
              <h2 id="courses-heading">Course and section administration</h2>
              <p>Repurposed from Student Dashboard Upcoming Courses: maintain the shared catalog, schedule, location, and instructor assignments used by faculty.</p>
              <form ref={courseFormRef} className="gpa-form" onSubmit={saveCourse}>
                <label htmlFor="course-code">Course code</label>
                <input id="course-code" value={courseForm.courseCode} onChange={(event) => setCourseForm({ ...courseForm, courseCode: event.target.value })} maxLength={20} required />
                <label htmlFor="course-title">Course title</label>
                <input id="course-title" value={courseForm.courseTitle} onChange={(event) => setCourseForm({ ...courseForm, courseTitle: event.target.value })} maxLength={120} required />
                <label htmlFor="course-section">Section</label>
                <input id="course-section" value={courseForm.section} onChange={(event) => setCourseForm({ ...courseForm, section: event.target.value })} maxLength={40} required />
                <label htmlFor="course-days">Meeting day(s)</label>
                <input id="course-days" value={courseForm.meetingDay} onChange={(event) => setCourseForm({ ...courseForm, meetingDay: event.target.value })} maxLength={80} required />
                <label htmlFor="course-time">Meeting time</label>
                <input id="course-time" value={courseForm.meetingTime} onChange={(event) => setCourseForm({ ...courseForm, meetingTime: event.target.value })} maxLength={80} required />
                <label htmlFor="course-location">Location</label>
                <input id="course-location" value={courseForm.location} onChange={(event) => setCourseForm({ ...courseForm, location: event.target.value })} maxLength={120} required />
                <label htmlFor="course-faculty">Faculty instructor</label>
                <input id="course-faculty" value={courseForm.facultyName} onChange={(event) => setCourseForm({ ...courseForm, facultyName: event.target.value })} maxLength={120} required />
                <button className="calculate-button" type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Saving…' : editingCourseId === null ? 'Add course section' : 'Save section changes'}
                </button>
                {editingCourseId !== null && (
                  <button
                    className="calculate-button admin-secondary-button"
                    type="button"
                    onClick={() => { setEditingCourseId(null); setCourseForm(emptyCourseForm) }}
                  >
                    Cancel edit
                  </button>
                )}
              </form>
              {courses.length === 0 ? <p>No course sections are registered.</p> : (
                <ul className="admin-record-list">
                  {courses.map((course) => (
                    <li key={course.id}>
                      <strong>{course.courseCode} · {course.section}</strong> — {course.courseTitle}
                      <br />{course.meetingDay}, {course.meetingTime} · {course.location} · {course.facultyName}
                      <div className="admin-actions">
                        <button type="button" onClick={() => editCourse(course)}>Edit</button>
                        <button type="button" onClick={() => void deleteCourse(course)}>Delete</button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section id="admin-audit-log" className="dashboard-card" aria-labelledby="audit-heading" tabIndex={-1}>
              <h2 id="audit-heading">Administrator audit trail</h2>
              <p>Recent successful faculty-account and course-section changes. Password values are never recorded.</p>
              {auditLog.length === 0 ? <p>No administrative changes have been recorded.</p> : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead><tr><th>When</th><th>Administrator</th><th>Action</th><th>Record</th><th>Details</th></tr></thead>
                    <tbody>{auditLog.map((entry) => (
                      <tr key={entry.id}>
                        <td>{new Date(entry.createdAt).toLocaleString()}</td>
                        <td>{entry.adminUsername}</td>
                        <td>{entry.action}</td>
                        <td>{entry.entityType} {entry.entityId ? `#${entry.entityId}` : ''}</td>
                        <td>{Object.entries(entry.details).map(([key, value]) => `${key}: ${String(value)}`).join(' · ')}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </main>
  )
}

export default Dashboardadmin
