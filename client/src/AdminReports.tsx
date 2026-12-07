import { useEffect, useState } from 'react'
import axios from 'axios'

type CourseSection = {
  courseID: number
  code: string | null
  title: string
  term: string | null
  sectionID: number | null
  enrollmentCount: number
}

type CourseReport = {
  key: string
  course: string
  term: string
  sections: number
  enrollment: number
}

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL
  || `${window.location.protocol}//${window.location.hostname}:3000`

function AdminReports() {
  const [courses, setCourses] = useState<CourseSection[]>([])
  const [search, setSearch] = useState('')
  const [term, setTerm] = useState('')
  const [resultLimit, setResultLimit] = useState(8)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadCourses() {
      try {
        const response = await axios.get<{ courses: CourseSection[] }>(
          `${apiBaseUrl.replace(/\/$/, '')}/api/admin/courses`,
          { signal: controller.signal, withCredentials: true },
        )
        setCourses(response.data.courses)
      } catch {
        if (!controller.signal.aborted) setError('Unable to load enrollment report.')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void loadCourses()
    return () => controller.abort()
  }, [])

  const terms = [...new Set(courses.flatMap((course) => course.term ? [course.term] : []))].sort()
  const grouped = new Map<string, CourseReport>()

  for (const course of courses) {
    if (!course.term) continue

    const key = `${course.courseID}-${course.term}`
    const row = grouped.get(key) ?? {
      key,
      course: `${course.code ?? ''} ${course.title}`.trim(),
      term: course.term,
      sections: 0,
      enrollment: 0,
    }

    if (course.sectionID !== null) row.sections += 1
    row.enrollment += course.enrollmentCount
    grouped.set(key, row)
  }

  const rows = [...grouped.values()].sort(
    (first, second) => first.course.localeCompare(second.course) || first.term.localeCompare(second.term),
  )
  const normalizedSearch = search.trim().toLowerCase()
  const matchingRows = rows.filter((row) => {
    const matchesTerm = !term || row.term === term
    const matchesSearch = !normalizedSearch
      || `${row.course} ${row.term}`.toLowerCase().includes(normalizedSearch)
    return matchesTerm && matchesSearch
  })
  const visibleRows = matchingRows.slice(0, resultLimit)
  const hasFilters = normalizedSearch.length > 0 || term.length > 0

  return (
    <section id="reports" className="dashboard-card" aria-labelledby="reports-heading" tabIndex={-1}>
      <h2 id="reports-heading">Reports</h2>

      <label htmlFor="report-search">Search course reports</label>
      <input
        id="report-search"
        type="search"
        placeholder="Course code or title..."
        value={search}
        onChange={(event) => {
          setSearch(event.target.value)
          setResultLimit(8)
        }}
      />

      <label htmlFor="report-term">Term</label>
      <select
        id="report-term"
        value={term}
        onChange={(event) => {
          setTerm(event.target.value)
          setResultLimit(8)
        }}
      >
        <option value="">Any term</option>
        {terms.map((availableTerm) => (
          <option key={availableTerm} value={availableTerm}>{availableTerm}</option>
        ))}
      </select>

      {loading && <p>Loading enrollment report...</p>}
      {error && <p role="alert">{error}</p>}

      {!loading && !error && !hasFilters && (
        <p>Search by course code or title, or choose a term to view enrollment totals.</p>
      )}

      {!loading && !error && hasFilters && (
        <div className="table-scroll">
          <p>Showing {visibleRows.length} of {matchingRows.length} matching course reports</p>
          <table>
            <thead>
              <tr>
                <th scope="col">Course</th>
                <th scope="col">Term</th>
                <th scope="col">Sections</th>
                <th scope="col">Enrollment</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => (
                <tr key={row.key}>
                  <td>{row.course}</td>
                  <td>{row.term}</td>
                  <td>{row.sections}</td>
                  <td>{row.enrollment}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {matchingRows.length === 0 && <p>No course reports match those filters.</p>}
          {visibleRows.length < matchingRows.length && (
            <button type="button" onClick={() => setResultLimit((current) => current + 8)}>
              Show 8 more
            </button>
          )}
        </div>
      )}

      <h3>Attendance and outcomes</h3>
      <p>Not connected: attendance data is not available in the current database queries.</p>
    </section>
  )
}

export default AdminReports