import { useEffect, useId, useState } from 'react'
import { listCourseRecords, courseRecordsError, type CourseRecord } from './facultyCoursesAPI'

type AllCoursesProps = {
  id?: string
  refreshKey?: number
  onSelect?: (courseId: number) => void
}

// Works on its own. A parent can optionally connect View to a record editor
// and change refreshKey after saving or deleting a course elsewhere.
export default function AllCourses({ id, refreshKey = 0, onSelect }: AllCoursesProps) {
  const labelId = useId()
  const [courses, setCourses] = useState<CourseRecord[]>([])
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [refreshCount, setRefreshCount] = useState(0)
  const [page, setPage] = useState(0)
  const pageSize = 5
  const lastPage = Math.max(0, Math.ceil(courses.length / pageSize) - 1)
  const visiblePage = Math.min(page, lastPage)
  const visibleCourses = courses.slice(visiblePage * pageSize, (visiblePage + 1) * pageSize)

  useEffect(() => {
    const controller = new AbortController()
    setBusy(true)
    setError('')
    // Define an async function inside the effect so the effect can return cleanup.
    async function loadCourses() {
      try {
        const records = await listCourseRecords(controller.signal)
        if (controller.signal.aborted) return

        // Updating state tells React to display the returned courses.
        setCourses(records)
      } catch (error) {
        if (controller.signal.aborted) return

        setCourses([])
        setError(courseRecordsError(error))
      } finally {
        if (!controller.signal.aborted) {
          setBusy(false)
        }
      }
    }

    // Start the request. loadCourses handles any errors in its catch block.
    void loadCourses()

    // Cancel an old request when refreshing or leaving this component.
    return () => controller.abort()
  }, [refreshKey, refreshCount])

  let statusMessage = 'Course records loaded.'
  if (busy) {
    statusMessage = 'Loading course records…'
  } else if (error) {
    statusMessage = ''
  }

  return (
    <section id={id} className="dashboard-card all-courses" aria-labelledby={`${labelId}-heading`} tabIndex={-1}>
      <details className="records-list" open>
        <summary><h2 id={`${labelId}-heading`}>All courses ({courses.length})</h2></summary>
        <div className="all-courses-content">
          <button type="button" disabled={busy} onClick={() => setRefreshCount((count) => count + 1)}>Refresh list</button>
          <p role="status">{statusMessage}</p>
          {error && <p role="alert" className="field-error">{error}</p>}
          <div className="records-table-scroll" role="region" aria-label="Saved course records" tabIndex={0}>
            <table>
              <caption>{courses.length} saved course records</caption>
              <thead>
                <tr>
                  <th scope="col">ID</th>
                  <th scope="col">Course Title</th>
                  <th scope="col">Section Number</th>
                  <th scope="col">Instructor</th>
                  <th scope="col">Enrollment Capacity</th>
                  <th scope="col">Course Materials</th>
                  {onSelect && <th scope="col">Action</th>}
                </tr>
              </thead>
              <tbody>
                {visibleCourses.map((course) => (
                  <tr key={course.crn}>
                    <td>{course.crn}</td>
                    <td>{course.courseTitle}</td>
                    <td>{course.sectionNumber}</td>
                    <td>{course.instructor}</td>
                    <td>{course.enrollment} / {course.seats}</td>
                    <td>{course.courseMaterials}</td>
                    {onSelect && (
                      <td>
                        <button
                          type="button"
                          disabled={busy}
                          aria-label={`View course ${course.crn}`}
                          onClick={() => onSelect(course.crn)}
                        >
                          View
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            {!busy && !error && courses.length === 0 && <p>No course records found.</p>}
          </div>
          <nav className="records-actions" aria-label="course records pages">
            <button type="button" disabled={busy || visiblePage === 0} onClick={() => setPage(visiblePage - 1)}>Previous</button>
            <span>Page {visiblePage + 1} of {lastPage + 1}</span>
            <button type="button" disabled={busy || visiblePage === lastPage} onClick={() => setPage(visiblePage + 1)}>Next</button>
          </nav>
        </div>
      </details>
    </section>
  )
}