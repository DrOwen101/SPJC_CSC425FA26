import {useEffect, useState } from 'react'
import axios from 'axios'

type CourseSection = {
  courseID: number
  code: string | null
  title: string
  subject: string | null
  credits: number | null
  sectionID: number | null
  section: string | null
  term: string | null
  enrollmentCount: number
  professorID: string | null
}

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ||  `${window.location.protocol}//${window.location.hostname}:3000`

function AdminCourseManagement() {
  const [courses, setCourses] = useState<CourseSection[]>([])
  const [term, setTerm] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [resultLimit, setResultLimit] = useState(8)

  useEffect(() => {
    const controller = new AbortController()

    async function loadCourses() {
      try {
        const response = await axios.get<{ courses: CourseSection[] }>(`${apiBaseUrl.replace(/\/$/, '')}/api/admin/courses`, {signal: controller.signal, withCredentials: true}, 
      )
      setCourses(response.data.courses)
      } catch {
        if(!controller.signal.aborted) {
          setError('Unable to load course information.')
        }
      } finally {
        if(!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }
  void loadCourses()
  return () => controller.abort()
  }, [])

  const terms = [...new Set(
    courses.flatMap((course) => course.term ? [course.term] : []),
  )].sort()

  const normalizedSearch = search.trim().toLowerCase()

  const matchCourses= courses.filter((course) => {
    const matchesTerm = !term || course.term == term
    const searchableText = [
      course.code,
      course.title,
      course.subject,
      course.term,
      course.section,
      course.professorID,
    ].filter(Boolean).join(' ').toLowerCase()

    return matchesTerm && (!normalizedSearch || searchableText.includes(normalizedSearch))
  })

  const visibleCourses = matchCourses.slice(0, resultLimit)
  const hasSearch = normalizedSearch.length > 0 || term.length > 0

  return (
    <section
      id="course-management"
      className="dashboard-card"
      aria-labelledby="course-management-heading"
      tabIndex={-1}
    >
      <h2 id = "course-management-heading">Course Management</h2>
      <label htmlFor='admin-course-search'>Search courses</label>
      <input  
        id="admin-course-search"
        type="search"
        placeholder='Course code, title, subject...'
        value={search}
        onChange={(event) => {
          setTerm(event.target.value)
          setResultLimit(8)
        }}
      />

      <label htmlFor='admin-course-term'>Term</label>
      <select
        id="admin-course-term"
        value={term}
        onChange={(event) => {
          setTerm(event.target.value)
          setResultLimit(8)
        }}
      >
        <option value="">Any term</option>
        {terms.map((availableTerm) => (
          <option key={availableTerm} value={availableTerm}>
            {availableTerm}
          </option>
        ))}
      </select>
      <label htmlFor="admin-course-term">Filter by term</label>
      <select
        id="admin-course-term"
        value={term}
        onChange={(event) => setTerm(event.target.value)}
      >
        <option value="">All terms</option>
        {terms.map((availableTerm) => (
          <option key={availableTerm} value={availableTerm}>
            {availableTerm}
          </option>
        ))}
      </select>

      {loading && <p> Loading courses...</p>}
      {error && <p role="alert">{error}</p>}

      {!loading && !error && (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Course</th>
                <th scope="col">Credits</th>
                <th scope="col">Term</th>
                <th scope="col">Section</th>
                <th scope="col">Professor ID</th>
                <th scope="col">Enrollment</th>
              </tr>
            </thead>
            <tbody>
              {visibleCourses.map((course, index) => (
                <tr key={`${course.courseID}-${course.sectionID ?? 'no-section'}-${index}`}>
                  <td>{course.code ? `${course.code} - ` : ''}{course.title}</td>
                  <td>{course.credits ?? '-'}</td>
                  <td>{course.term ?? 'Not scheduled'}</td>
                  <td>{course.section ?? '-'}</td>
                  <td>{course.professorID ?? 'Unassigned'}</td>
                  <td>{course.enrollmentCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {matchCourses.length === 0 && <p>No courses match those search filters.</p>}
          {visibleCourses.length < matchCourses.length && (
            <button type='button' onClick={() => setResultLimit((current) => current + 8)}>
              Show 8 more
            </button>
          )}
        </div>
      )}
    </section>
  )
}

export default AdminCourseManagement