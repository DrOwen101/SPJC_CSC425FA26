import { useState, type FormEvent } from 'react'
import axios, { type AxiosInstance } from 'axios'

type CourseAttendance = {
  courseCode: string
  title: string
  total: number
  present: number
  absent: number
  late: number
}

type Props = {
  api: AxiosInstance
  auth: { username: string; password: string }
}

export default function AdminAttendanceReport({ api, auth }: Props) {
  const [course, setCourse] = useState('')
  const [courses, setCourses] = useState<CourseAttendance[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function loadReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setCourses(null)

    try {
      const { data } = await api.get<{ courses: CourseAttendance[] }>(
        '/api/admin/attendance-report',
        { auth, params: { course: course.trim() } },
      )
      setCourses(data.courses)
    } catch (requestError) {
      const detail = axios.isAxiosError<{ error?: string }>(requestError)
        ? requestError.response?.data?.error
        : undefined
      setError(detail || 'Unable to load the attendance report.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section
      id="reports"
      className="dashboard-card"
      aria-labelledby="attendance-report-heading"
      tabIndex={-1}
    >
      <h2 id="attendance-report-heading">Attendance Report</h2>
      <p id="attendance-report-help">Leave the course code blank to compare attendance across all courses.</p>

      <form onSubmit={loadReport}>
        <label htmlFor="attendance-course">Course code</label>{' '}
        <input
          id="attendance-course"
          value={course}
          onChange={(event) => setCourse(event.target.value)}
          aria-describedby="attendance-report-help"
          placeholder="BUS110"
          maxLength={30}
          disabled={busy}
        />{' '}
        <button type="submit" disabled={busy}>
          {busy ? 'Loading…' : 'Run report'}
        </button>
      </form>

      {error && <p role="alert">{error}</p>}
      {courses && (
        <p role="status">
          {courses.length === 0 ? 'No course matches that code.' : `Courses found: ${courses.length}`}
        </p>
      )}
      {courses && courses.length > 0 && (
        <div style={{ overflowX: 'auto' }}>
          <table>
            <caption>Recorded attendance by course</caption>
            <thead>
              <tr>
                <th scope="col">Course</th>
                <th scope="col">Present</th>
                <th scope="col">Absent</th>
                <th scope="col">Late</th>
                <th scope="col">Total</th>
              </tr>
            </thead>
            <tbody>
              {courses.map((row) => (
                <tr key={row.courseCode}>
                  <th scope="row">{row.courseCode}<br />{row.title}</th>
                  <td>{row.present}</td>
                  <td>{row.absent}</td>
                  <td>{row.late}</td>
                  <td>{row.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}