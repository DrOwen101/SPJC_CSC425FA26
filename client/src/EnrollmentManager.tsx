import { useEffect, useState, type SubmitEvent } from 'react'
import SectionPicker from './SectionPicker'
import { useRoster } from './useRoster'
import { errorMessage } from './apiClient'
import { enrollStudent, getAnyRoster, listActiveStudents, removeEnrollment, type AdminSection, type StudentOption } from './adminApi'
import type { RosterEntry } from './facultyApi'

type EnrollmentManagerProps = { sections: AdminSection[]; refreshKey: number; onSaved: () => void }

// Lab 13 repurposed module (from the faculty Class Roster). It keeps the same
// section picker, roster hook, and table. It changes the scope and workflow:
// any section instead of only your own, and the admin can add or remove
// students instead of only reading the list.
function EnrollmentManager({ sections, refreshKey, onSaved }: EnrollmentManagerProps) {
  const [sectionId, setSectionId] = useState<number | null>(null)
  const { roster, loading, error } = useRoster(sectionId, refreshKey, getAnyRoster)
  const [students, setStudents] = useState<StudentOption[]>([])
  const [studentId, setStudentId] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [saveError, setSaveError] = useState('')

  useEffect(() => {
    listActiveStudents().then(setStudents).catch((requestError) => setSaveError(errorMessage(requestError)))
  }, [])

  const section = sections.find((row) => row.id === sectionId)
  const enrolledIds = new Set(roster.map((entry) => entry.studentId))
  const choices = students.filter((student) => !enrolledIds.has(student.id))

  function chooseSection(id: number) {
    setSectionId(id)
    setStudentId('')
    setMessage('')
    setSaveError('')
  }

  async function add(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (sectionId === null || !studentId) return
    const student = students.find((row) => row.id === Number(studentId))
    setBusy(true)
    setMessage('')
    setSaveError('')
    try {
      const created = await enrollStudent(sectionId, Number(studentId))
      setMessage(created
        ? `Enrolled. ${student?.name} was added to this section.`
        : `${student?.name} was already enrolled. Nothing changed.`)
      setStudentId('')
      onSaved()
    } catch (requestError) {
      setSaveError(errorMessage(requestError))
    } finally {
      setBusy(false)
    }
  }

  async function remove(entry: RosterEntry) {
    if (sectionId === null) return
    if (!window.confirm(`Remove ${entry.firstName} ${entry.lastName} from this section?`)) return
    setBusy(true)
    setMessage('')
    setSaveError('')
    try {
      await removeEnrollment(sectionId, entry.enrollmentId)
      setMessage(`Removed. ${entry.firstName} ${entry.lastName} is no longer enrolled in this section.`)
      onSaved()
    } catch (requestError) {
      setSaveError(errorMessage(requestError))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section id="enrollment-management" className="dashboard-card faculty-card faculty-wide" aria-labelledby="enrollment-management-heading" tabIndex={-1}>
      <h2 id="enrollment-management-heading">Enrollment Management</h2>
      <div className="faculty-form">
        <SectionPicker id="enrollment-section" sections={sections} value={sectionId} onChange={chooseSection}
          placeholder="Choose any section" />
      </div>
      {loading && <p role="status">Loading roster…</p>}
      {error && <p className="faculty-error" role="alert">{error}</p>}
      {message && <p className="faculty-status" role="status">{message}</p>}
      {saveError && <p className="faculty-error" role="alert">{saveError}</p>}
      {section && !loading && !error && (
        <>
          <p>{roster.length} of {section.capacity} seats filled · Instructor: {section.instructorName}</p>
          <form className="faculty-row" onSubmit={add} noValidate>
            <label htmlFor="enroll-student">Add a student</label>
            <select id="enroll-student" value={studentId} onChange={(event) => setStudentId(event.target.value)}>
              <option value="">Choose an active student</option>
              {choices.map((student) => <option key={student.id} value={student.id}>{student.name} · {student.majorName}</option>)}
            </select>
            <button type="submit" disabled={busy || !studentId}>Enroll</button>
          </form>
          {roster.length === 0 ? <p>No students are enrolled in this section.</p> : (
            <div className="faculty-table-wrap">
              <table>
                <caption>{roster.length} students enrolled</caption>
                <thead>
                  <tr><th scope="col">Student</th><th scope="col">Email</th><th scope="col">Major</th><th scope="col">Final grade</th><th scope="col">Action</th></tr>
                </thead>
                <tbody>
                  {roster.map((entry) => (
                    <tr key={entry.enrollmentId}>
                      <th scope="row">{entry.lastName}, {entry.firstName}</th>
                      <td>{entry.email}</td>
                      <td>{entry.majorName}</td>
                      <td>{entry.finalGrade ?? 'Not posted'}</td>
                      <td>
                        <button type="button" onClick={() => remove(entry)} disabled={busy}
                          aria-label={`Remove ${entry.firstName} ${entry.lastName}`}>
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  )
}

export default EnrollmentManager
