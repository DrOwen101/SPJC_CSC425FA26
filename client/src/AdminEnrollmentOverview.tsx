import { useEffect, useState } from 'react'
import axios from 'axios'
import { dashboardApi } from './dashboardApi'

type CourseSection = {
  sectionId: string
  courseCode: string
  term: string
  sectionName: string
  enrollmentCount: number
}

type RosterStudent = {
  studentID: string
  firstName: string
  lastName: string
  major: string
}

function AdminEnrollmentOverview() {
  const [sections, setSections] = useState<CourseSection[]>([])
  const [sectionId, setSectionId] = useState('')
  const [students, setStudents] = useState<RosterStudent[]>([])
  const [isLoadingSections, setIsLoadingSections] = useState(true)
  const [isLoadingRoster, setIsLoadingRoster] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let isMounted = true

    async function loadSections() {
      try {
        const response = await dashboardApi.get<{ sections: CourseSection[] }>('/api/admin/sections')
        if (!isMounted) return
        setSections(response.data.sections)
        if (response.data.sections.length > 0) {
          setSectionId(response.data.sections[0].sectionId)
        }
      } catch (error) {
        if (isMounted) {
          setErrorMessage(
            axios.isAxiosError<{ error?: string }>(error)
              ? error.response?.data?.error || 'Unable to load course sections.'
              : 'Unable to load course sections.',
          )
        }
      } finally {
        if (isMounted) setIsLoadingSections(false)
      }
    }

    void loadSections()
    return () => {
      isMounted = false
    }
  }, [])

  useEffect(() => {
    if (!sectionId) {
      setStudents([])
      return
    }

    let isMounted = true
    async function loadRoster() {
      setIsLoadingRoster(true)
      setErrorMessage('')
      try {
        const response = await dashboardApi.get<{ students: RosterStudent[] }>(
          `/api/admin/sections/${encodeURIComponent(sectionId)}/roster`,
        )
        if (isMounted) setStudents(response.data.students)
      } catch (error) {
        if (isMounted) {
          setErrorMessage(
            axios.isAxiosError<{ error?: string }>(error)
              ? error.response?.data?.error || 'Unable to load this section roster.'
              : 'Unable to load this section roster.',
          )
        }
      } finally {
        if (isMounted) setIsLoadingRoster(false)
      }
    }

    void loadRoster()
    return () => {
      isMounted = false
    }
  }, [sectionId])

  const selectedSection = sections.find((section) => section.sectionId === sectionId)

  return (
    <section id="course-management" className="dashboard-card" aria-labelledby="course-management-heading" tabIndex={-1}>
      <h2 id="course-management-heading">Campus Enrollment Overview</h2>
      <p>Review enrollment across campus sections. Faculty continue to see only their assigned course rosters.</p>

      <label htmlFor="admin-roster-section">Course section</label>
      <select
        id="admin-roster-section"
        value={sectionId}
        onChange={(event) => setSectionId(event.target.value)}
        disabled={isLoadingSections || sections.length === 0}
      >
        {sections.map((section) => (
          <option key={section.sectionId} value={section.sectionId}>
            {section.courseCode} · {section.term} · Section {section.sectionName}
          </option>
        ))}
      </select>

      {isLoadingSections && <p role="status">Loading campus sections…</p>}
      {!isLoadingSections && sections.length === 0 && !errorMessage && (
        <p>No course sections are available.</p>
      )}
      {selectedSection && (
        <p className="status-label admin-enrollment-count">Enrolled students: {selectedSection.enrollmentCount}</p>
      )}
      {isLoadingRoster && <p role="status">Loading section roster…</p>}
      {errorMessage && <p className="field-error" role="alert">{errorMessage}</p>}
      {!isLoadingRoster && sectionId && students.length === 0 && !errorMessage && (
        <p>No students are enrolled in this section.</p>
      )}
      {students.length > 0 && (
        <div className="admin-table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Student ID</th>
                <th scope="col">Name</th>
                <th scope="col">Major</th>
              </tr>
            </thead>
            <tbody>
              {students.map((student) => (
                <tr key={student.studentID}>
                  <td>{student.studentID}</td>
                  <td>{student.firstName} {student.lastName}</td>
                  <td>{student.major}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export default AdminEnrollmentOverview
