import { useEffect, useState } from 'react'
import axios from 'axios'

const API = 'http://localhost:3000/api/admin'

type EnrollmentTrend = {
  semester: string
  enrollment_count: number
}

type AttendanceConcern = {
  student_id: number
  first_name: string
  last_name: string
  section_id: number
  course_code: string
  section_code: string
  semester: string
  absence_count: number
}

export function AdminEnrollmentTrends() {
  const [trends, setTrends] = useState<EnrollmentTrend[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    axios.get<{ trends: EnrollmentTrend[] }>(
      `${API}/enrollment-trends`,
      {
        withCredentials: true,
        signal: controller.signal,
      }
    )
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          setTrends(data.trends)
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError('Unable to load enrollment trends.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })

    return () => controller.abort()
  }, [])

  const maximum = Math.max(
    1,
    ...trends.map((trend) => trend.enrollment_count)
  )

  const total = trends.reduce(
    (sum, trend) => sum + trend.enrollment_count,
    0
  )

  return (
    <section
      id="admin-enrollment-trends"
      className="dashboard-card student-records"
      aria-labelledby="enrollment-trends-heading"
      tabIndex={-1}
    >
      <h2 id="enrollment-trends-heading">
        Enrollment Trends
      </h2>

      <p>
        Review active section enrollments across academic terms.
      </p>

      {loading && (
        <p role="status">Loading enrollment trends...</p>
      )}

      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}

      {!loading && !error && trends.length === 0 && (
        <p>No enrollment data is available.</p>
      )}

      {!loading && !error && trends.length > 0 && (
        <>
          <p>
            <strong>Total recorded enrollments: {total}</strong>
          </p>

          <div className="admin-chart" aria-hidden="true">
            {trends.map((trend) => (
              <div
                className="admin-chart-row"
                key={trend.semester}
              >
                <span>{trend.semester}</span>

                <div className="admin-chart-track">
                  <div
                    className="admin-chart-bar"
                    style={{
                      width:
                        `${100 * trend.enrollment_count / maximum}%`,
                    }}
                  />
                </div>

                <strong>{trend.enrollment_count}</strong>
              </div>
            ))}
          </div>

          <div className="student-records-table-wrapper">
            <table className="student-records-table">
              <caption>Enrollment by academic term</caption>

              <thead>
                <tr>
                  <th scope="col">Semester</th>
                  <th scope="col">Enrollments</th>
                </tr>
              </thead>

              <tbody>
                {trends.map((trend) => (
                  <tr key={trend.semester}>
                    <td>{trend.semester}</td>
                    <td>{trend.enrollment_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="admin-note">
            Counts represent section enrollments, not unique
            students. Only active student records are counted.
          </p>
        </>
      )}
    </section>
  )
}

export function AdminAttendanceConcerns({
  onSelectSection,
}: {
  onSelectSection: (sectionId: number) => void
}) {
  const [concerns, setConcerns] = useState<AttendanceConcern[]>([])
  const [threshold, setThreshold] = useState(3)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    axios.get<{
      concerns: AttendanceConcern[]
      threshold: number
    }>(
      `${API}/attendance-concerns`,
      {
        withCredentials: true,
        signal: controller.signal,
      }
    )
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          setConcerns(data.concerns)
          setThreshold(data.threshold)
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError('Unable to load attendance concerns.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })

    return () => controller.abort()
  }, [])

  return (
    <section
      id="admin-attendance-concerns"
      className="dashboard-card student-records"
      aria-labelledby="attendance-concerns-heading"
      tabIndex={-1}
    >
      <h2 id="attendance-concerns-heading">
        Attendance Concerns
      </h2>

      <p>
        Students with {threshold} or more recorded absences
        in an individual section.
      </p>

      {loading && (
        <p role="status">Loading attendance concerns...</p>
      )}

      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}

      {!loading && !error && concerns.length === 0 && (
        <p>No students currently meet the absence threshold.</p>
      )}

      {!loading && !error && concerns.length > 0 && (
        <>
          <p>
            <strong>
              Flagged section enrollments: {concerns.length}
            </strong>
          </p>

          <div className="student-records-table-wrapper">
            <table className="student-records-table">
              <thead>
                <tr>
                  <th scope="col">Student</th>
                  <th scope="col">Section</th>
                  <th scope="col">Absences</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>

              <tbody>
                {concerns.map((concern) => (
                  <tr
                    key={
                      `${concern.section_id}-${concern.student_id}`
                    }
                  >
                    <td>
                      {concern.first_name} {concern.last_name}
                    </td>

                    <td>
                      {concern.course_code}
                      {' — '}
                      {concern.section_code}
                      <br />
                      {concern.semester}
                    </td>

                    <td className="admin-warning">
                      {concern.absence_count}
                    </td>

                    <td>
                      <a
                        href="#admin-roster"
                        onClick={() =>
                          onSelectSection(concern.section_id)
                        }
                      >
                        View roster
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <p className="admin-note">
        This demonstration threshold identifies possible
        outreach needs. It is not an official attendance
        policy or prediction of academic failure.
      </p>
    </section>
  )
}
