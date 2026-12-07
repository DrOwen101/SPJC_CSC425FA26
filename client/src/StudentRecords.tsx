import { useEffect, useId, useState, type SubmitEvent } from 'react'
import {
  createStudentRecord, deleteStudentRecord, getStudentRecord,
  listStudentRecords,
  studentRecordsError, updateStudentRecord,
  type StudentInput, type StudentRecord,
} from './StudentRecordsApi'

function emptyStudent(): StudentInput {
  return {
    firstName: '',
    lastName: '',
    major: '',
    courseID: 0,
    email: '',
    enrollmentYear: new Date().getFullYear(),
    isActive: true,
    role: '',
  }
}

type StudentRecordsProps = {
  id?: string
  selection?: { studentID: number; requestKey: number }
  onChange?: () => void
}

export default function StudentRecords({ id, selection, onChange }: StudentRecordsProps) {
  const labelId = useId()
  const selectedId = selection?.studentID
  const selectionRequest = selection?.requestKey
 const [students, setStudents] = useState<StudentInput[]>([])
  const [selected, setSelected] = useState<StudentRecord | null>(null)
  const [draft, setDraft] = useState<StudentInput>(emptyStudent)
  const [lookupId, setLookupId] = useState('')
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('Loading student records…')
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    setBusy(true)
    setError('')
    setSelected(null)
    setDraft(emptyStudent())
    setConfirmDelete(false)
    setMessage('Loading student records…')
    async function loadForm() {
      try {
        // These independent requests can run together. Promise.all waits for both.
        const [options, student] = await Promise.all([
          listStudentRecords(controller.signal),
          selectedId === undefined ? undefined : getStudentRecord(selectedId, controller.signal),
        ])
        if (controller.signal.aborted) return

        setStudents(options)
        if (student) {
          selectStudent(student)
          setMessage(`Retrieved student #${student.studentID} from the database.`)
        } else {
          setMessage('Student records loaded.')
        }
      } catch (error) {
        if (controller.signal.aborted) return

        setError(studentRecordsError(error))
        setMessage('')
      } finally {
        if (!controller.signal.aborted) {
          setBusy(false)
        }
      }
    }

    void loadForm()
    return () => controller.abort()
  }, [selectedId, selectionRequest])

  function selectStudent(student: StudentRecord) {
    setSelected(student)
    // Only writable fields belong in POST/PUT bodies; IDs and timestamps are server-owned.
    setDraft({
      firstName: student.firstName,
      lastName: student.lastName,
      major: student.major,
      courseID: student.courseID,
      email: student.email,
      enrollmentYear: student.enrollmentYear,
      isActive: student.isActive,
      role: student.role,
    })
    setLookupId(String(student.studentID))
    setConfirmDelete(false)
  }

  // Each action supplies its API call. This helper handles the shared UI steps:
  // show progress, await the action, display errors, and enable the form again.
  async function runStudentAction(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setError('')
    setMessage('Working…')
    try {
      await action()
    } catch (error) {
      setError(studentRecordsError(error))
      setMessage('')
    } finally {
      setBusy(false)
    }
  }

  function newStudent() {
    setSelected(null)
    setDraft(emptyStudent())
    setConfirmDelete(false)
    setError('')
    setMessage('Enter a new fictional student.')
  }

  async function retrieve(id: number) {
    await runStudentAction(async () => {
      // Clear stale details so a failed lookup cannot display the previous student.
      setSelected(null)
      setDraft(emptyStudent())
      setConfirmDelete(false)
      const student = await getStudentRecord(id)
      selectStudent(student)
      setMessage(`Retrieved student #${student.studentID} from the database.`)
    })
  }

  async function handleLookup(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    await retrieve(Number(lookupId))
  }

  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    await runStudentAction(async () => {
      let saved: StudentRecord
      if (selected) {
        saved = await updateStudentRecord(selected.studentID, draft)
      } else {
        saved = await createStudentRecord(draft)
      }
      selectStudent(saved)
      onChange?.()
      setMessage(`${selected ? 'Updated' : 'Created'} student #${saved.studentID}. Retrieve by ID to read it again.`)
    })
  }

  async function remove() {
    if (!selected) return
    const id = selected.studentID
    await runStudentAction(async () => {
      await deleteStudentRecord(id)
      onChange?.()
      setSelected(null)
      setDraft(emptyStudent())
      setConfirmDelete(false)
      setMessage(`Deleted student #${id}. Retrieve by ID to verify it no longer exists.`)
    })
  }

  return (
    <section id={id} className="dashboard-card student-records" aria-labelledby={`${labelId}-records-heading`} tabIndex={-1}>
      <div className="records-heading-row">
        <div><h2 id={`${labelId}-records-heading`}>Student records</h2><p>Create, retrieve, edit, and delete fictional student records.</p></div>
      </div>
      <p role="status" aria-live="polite">{message}</p>
      {error && <p role="alert" className="field-error">{error}</p>}

      <form className="records-lookup" onSubmit={handleLookup}>
        <label htmlFor={`${labelId}-record-lookup-id`}>Student record ID</label>
        <input id={`${labelId}-record-lookup-id`} type="number" required min="1" max="2147483647" step="1"
          value={lookupId} disabled={busy} onChange={(event) => setLookupId(event.target.value)} />
        <button disabled={busy} type="submit">Retrieve by ID</button>
      </form>

      <h3>{selected ? `Edit student #${selected.studentID}` : 'New student'}</h3>
      {selected && <dl className="records-saved" aria-label="Saved student details">
        <div><dt>Saved name</dt><dd>{selected.firstName} {selected.lastName}</dd></div>
        <div><dt>Saved email</dt><dd>{selected.email}</dd></div>
        <div><dt>Saved major</dt><dd>{selected.major}</dd></div>
        <div><dt>Saved courseID</dt><dd>{selected.courseID}</dd></div>
        <div><dt>Saved enrollment year</dt><dd>{selected.enrollmentYear}</dd></div>
        <div><dt>Saved status</dt><dd>{selected.isActive ? 'Active' : 'Inactive'}</dd></div>
      </dl>}
      <form onSubmit={save}>
        <fieldset disabled={busy}>
          <legend>Student information</legend>
          <div className="records-fields">
            <label htmlFor={`${labelId}-record-first`}>First name<input id={`${labelId}-record-first`} required maxLength={50} value={draft.firstName}
              onChange={(event) => setDraft({ ...draft, firstName: event.target.value })} /></label>
            <label htmlFor={`${labelId}-record-last`}>Last name<input id={`${labelId}-record-last`} required maxLength={50} value={draft.lastName}
              onChange={(event) => setDraft({ ...draft, lastName: event.target.value })} /></label>
            <label htmlFor={`${labelId}-record-major`}>Major<input id={`${labelId}-record-major`} required maxLength={50} value={draft.major}
              onChange={(event) => setDraft({ ...draft, major: event.target.value })} /></label>
            <label htmlFor={`${labelId}-record-course`}>Course ID<input id={`${labelId}-record-course`} type="number" min="1" max="2100" step="1" required value={draft.courseID || ''}
              onChange={(event) => setDraft({ ...draft, courseID: Number(event.target.value) })} /></label>
            <label htmlFor={`${labelId}-record-email`}>Email<input id={`${labelId}-record-email`} type="email" required maxLength={254} value={draft.email}
              onChange={(event) => setDraft({ ...draft, email: event.target.value })} /></label>
            <label htmlFor={`${labelId}-record-year`}>Enrollment year<input id={`${labelId}-record-year`} type="number" min="2000" max="2100" step="1" required value={draft.enrollmentYear || ''}
              onChange={(event) => setDraft({ ...draft, enrollmentYear: Number(event.target.value) })} /></label>
            <label className="records-checkbox" htmlFor={`${labelId}-record-active`}><input id={`${labelId}-record-active`} type="checkbox" checked={draft.isActive}
              onChange={(event) => setDraft({ ...draft, isActive: event.target.checked })} />Active student</label>
          </div>
          <div className="records-actions">
            <button type="submit" disabled={students.length === 0}>{selected ? 'Save changes' : 'Create student'}</button>
            {selected && <button type="button" onClick={newStudent}>New student</button>}
            {selected && !confirmDelete && <button type="button" className="records-delete" onClick={() => setConfirmDelete(true)}>Delete record</button>}
          </div>
          {confirmDelete && selected && <div className="records-confirm">
            <p>Delete student #{selected.studentID}, {selected.firstName} {selected.lastName}? This permanently removes the record.</p>
            <div className="records-actions"><button type="button" className="records-delete" onClick={remove}>Confirm delete</button>
              <button type="button" onClick={() => setConfirmDelete(false)}>Cancel delete</button></div>
          </div>}
        </fieldset>
      </form>
    </section>
  )
}