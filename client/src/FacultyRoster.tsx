/** Shared class roster for faculty and administrator workflows. */

import { useEffect, useState } from 'react'
import axios from 'axios'
import StudentRecordsTable from './StudentRecordsTable'

export type RosterStudent = {
  student_id: number
  first_name: string
  last_name: string
  email: string
  is_active: boolean
  major?: string
}

type Props = {
  sectionId: number | null
  mode?: 'faculty' | 'admin'
}

const API = 'http://localhost:3000/api'

function FacultyRoster({
  sectionId,
  mode = 'faculty',
}: Props) {
  const [students, setStudents] = useState<RosterStudent[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  const isAdmin = mode === 'admin'

  useEffect(() => {
    setStudents([])
    setError('')

    if (sectionId === null) {
      setLoading(false)
      return
    }

    const controller = new AbortController()
    setLoading(true)

    axios.get<{ students: RosterStudent[] }>(
      `${API}/${mode}/sections/${sectionId}/students`,
      {
        withCredentials: true,
        signal: controller.signal,
      }
    )
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          setStudents(data.students)
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError('Unable to load class roster.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })

    return () => controller.abort()
  }, [sectionId, mode])

  const activeCount = students.filter(
    (student) => student.is_active
  ).length

  const visibleStudents = students.filter((student) => {
    if (!isAdmin || statusFilter === 'all') return true

    if (statusFilter === 'active') {
      return student.is_active
    }

    return !student.is_active
  })

  const sectionName = isAdmin
    ? 'admin-roster'
    : 'class-rosters'

  return (
    <section
      id={sectionName}
      className="dashboard-card student-records"
      aria-labelledby={`${sectionName}-heading`}
      tabIndex={-1}
    >
      <h2 id={`${sectionName}-heading`}>
        {isAdmin ? 'Administrative Class Roster' : 'Class Roster'}
      </h2>

      <p>
        {isAdmin
          ? 'Review student enrollment across faculty sections.'
          : 'Students enrolled in the selected faculty section.'}
      </p>

      {sectionId === null ? (
        <p>
          {isAdmin
            ? 'Select a section above.'
            : 'Select an assigned section above.'}
        </p>
      ) : (
        <>
          {loading && (
            <p role="status">Loading roster...</p>
          )}

          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}

          {!loading && !error && (
            <>
              <h3>Enrolled Students ({students.length})</h3>

              {isAdmin && (
                <>
                  <p>
                    Active: {activeCount}
                    {' | '}
                    Inactive: {students.length - activeCount}
                  </p>

                  <label htmlFor="admin-roster-filter">
                    Student status
                  </label>{' '}

                  <select
                    id="admin-roster-filter"
                    value={statusFilter}
                    onChange={(event) =>
                      setStatusFilter(event.target.value)
                    }
                  >
                    <option value="all">All students</option>
                    <option value="active">Active students</option>
                    <option value="inactive">Inactive students</option>
                  </select>
                </>
              )}

              {visibleStudents.length === 0 ? (
                <p>No students match the current selection.</p>
              ) : (
                <StudentRecordsTable
                  students={visibleStudents.map((student) => ({
                    ...student,
                    id: student.student_id,
                  }))}
                  extraHeaders={
                    isAdmin
                      ? <th scope="col">Major</th>
                      : undefined
                  }
                  renderExtraCells={
                    isAdmin
                      ? (student) => (
                          <td>{student.major ?? 'Unknown'}</td>
                        )
                      : undefined
                  }
                />
              )}
            </>
          )}
        </>
      )}
    </section>
  )
}

export default FacultyRoster
