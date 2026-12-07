import { useEffect, useState } from 'react'
import { errorMessage } from './apiClient'
import { listFaculty, updateSection, type AdminSection, type FacultyOption } from './adminApi'
import { sectionLabel } from './facultyApi'

type CourseManagementProps = { sections: AdminSection[]; onSaved: () => void }
type Draft = { instructorId: number; capacity: string }

// Lab 13 new feature 2 (design: "Course Management", faculty assignments and
// enrollment capacity): assign the instructor and seat limit for any section.
function CourseManagement({ sections, onSaved }: CourseManagementProps) {
  const [faculty, setFaculty] = useState<FacultyOption[]>([])
  const [drafts, setDrafts] = useState<Record<number, Draft>>({})
  const [savingId, setSavingId] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    listFaculty().then(setFaculty).catch((requestError) => setError(errorMessage(requestError)))
  }, [])

  function draftFor(section: AdminSection): Draft {
    return drafts[section.id] ?? { instructorId: section.instructorId, capacity: String(section.capacity) }
  }

  function changed(section: AdminSection) {
    const draft = draftFor(section)
    return draft.instructorId !== section.instructorId || draft.capacity !== String(section.capacity)
  }

  async function save(section: AdminSection) {
    const draft = draftFor(section)
    const capacity = Number(draft.capacity)
    setMessage('')
    setError('')
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 300) {
      setError('Capacity must be a whole number from 1 to 300.')
      return
    }
    setSavingId(section.id)
    try {
      const saved = await updateSection(section.id, draft.instructorId, capacity)
      const instructor = faculty.find((person) => person.id === saved.instructorId)?.name ?? 'the selected instructor'
      setMessage(`Saved. ${section.courseCode}-${section.sectionNumber} is taught by ${instructor} with ${saved.capacity} seats.`)
      setDrafts((previous) => {
        const next = { ...previous }
        delete next[section.id]
        return next
      })
      onSaved()
    } catch (requestError) {
      setError(errorMessage(requestError))
    } finally {
      setSavingId(null)
    }
  }

  return (
    <section id="course-management" className="dashboard-card faculty-card faculty-wide" aria-labelledby="course-management-heading" tabIndex={-1}>
      <h2 id="course-management-heading">Course Management</h2>
      {message && <p className="faculty-status" role="status">{message}</p>}
      {error && <p className="faculty-error" role="alert">{error}</p>}
      {sections.length === 0 ? <p>No sections found.</p> : (
        <div className="faculty-table-wrap">
          <table>
            <caption>Choose an instructor and seat limit, then select Save</caption>
            <thead>
              <tr><th scope="col">Section</th><th scope="col">Enrolled</th><th scope="col">Instructor</th><th scope="col">Capacity</th><th scope="col">Action</th></tr>
            </thead>
            <tbody>
              {sections.map((section) => {
                const draft = draftFor(section)
                return (
                  <tr key={section.id}>
                    <th scope="row">{sectionLabel(section)}</th>
                    <td>{section.studentCount}</td>
                    <td>
                      <label className="visually-hidden" htmlFor={`instructor-${section.id}`}>Instructor for {section.courseCode}-{section.sectionNumber}</label>
                      <select id={`instructor-${section.id}`} value={draft.instructorId}
                        onChange={(event) => setDrafts({ ...drafts, [section.id]: { ...draft, instructorId: Number(event.target.value) } })}>
                        {faculty.map((person) => <option key={person.id} value={person.id}>{person.name} ({person.employeeNumber})</option>)}
                      </select>
                    </td>
                    <td>
                      <label className="visually-hidden" htmlFor={`capacity-${section.id}`}>Capacity for {section.courseCode}-{section.sectionNumber}</label>
                      <input id={`capacity-${section.id}`} className="admin-number" type="number" min={1} max={300} inputMode="numeric"
                        value={draft.capacity}
                        onChange={(event) => setDrafts({ ...drafts, [section.id]: { ...draft, capacity: event.target.value } })} />
                    </td>
                    <td>
                      <button type="button" onClick={() => save(section)} disabled={savingId !== null || !changed(section)}>
                        {savingId === section.id ? 'Saving…' : 'Save'}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export default CourseManagement
