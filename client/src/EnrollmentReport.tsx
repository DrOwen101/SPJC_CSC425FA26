import { useEffect, useState } from 'react'
import { errorMessage } from './apiClient'
import { averageGpa } from './gradeScale'
import { getEnrollmentReport, type ReportSection } from './adminApi'

type EnrollmentReportProps = { refreshKey: number }

// Lab 13 repurposed module (from the faculty Section GPA Summary). It keeps the
// shared 4.0 scale and averaging from gradeScale.ts and the posted vs missing
// count. It changes the scope from one of your own sections to every section
// at once, adds seats filled against capacity, and adds a campus-wide total.
function EnrollmentReport({ refreshKey }: EnrollmentReportProps) {
  const [rows, setRows] = useState<ReportSection[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let current = true
    setLoading(true)
    setError('')
    getEnrollmentReport()
      .then((data) => { if (current) setRows(data) })
      .catch((requestError) => { if (current) setError(errorMessage(requestError)) })
      .finally(() => { if (current) setLoading(false) })
    return () => { current = false }
  }, [refreshKey])

  const allGrades = rows.flatMap((row) => row.grades)
  const totalStudents = rows.reduce((total, row) => total + row.studentCount, 0)
  const overall = averageGpa(allGrades)
  const format = (gpa: number | null) => (gpa === null ? '--' : gpa.toFixed(2))

  return (
    <section id="reports" className="dashboard-card faculty-card faculty-wide" aria-labelledby="reports-heading" tabIndex={-1}>
      <h2 id="reports-heading">Enrollment and Grade Report</h2>
      {loading && <p role="status">Loading report…</p>}
      {error && <p className="faculty-error" role="alert">{error}</p>}
      {!loading && !error && (
        <>
          <p className="metric" aria-live="polite">{format(overall)}</p>
          <p>Average of all posted grades across {rows.length} sections · equal weight per grade</p>
          <p>{totalStudents} enrollments · {allGrades.length} grades posted · {totalStudents - allGrades.length} still missing</p>
          <div className="faculty-table-wrap">
            <table>
              <caption>Every section, all instructors</caption>
              <thead>
                <tr><th scope="col">Section</th><th scope="col">Instructor</th><th scope="col">Seats filled</th><th scope="col">Grades posted</th><th scope="col">Section GPA</th></tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <th scope="row">{row.courseCode}-{row.sectionNumber} ({row.termCode})</th>
                    <td>{row.instructorName}</td>
                    <td>{row.studentCount} of {row.capacity}</td>
                    <td>{row.grades.length} of {row.studentCount}</td>
                    <td>{format(averageGpa(row.grades))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}

export default EnrollmentReport
