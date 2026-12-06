import { useEffect, useId, useState, type SubmitEvent } from 'react'
import {createFaculty,deleteFaculty, getFaculty, facultyError, updateFaculty, type Faculty, type FacultyInput} from './facultyAPI.ts'

function emptyFaculty():FacultyInput{
  return{
    employee_number:'',
    first_name:'',
    last_name:'',
    email:'',
    isActive: true
  }
}

type FacultyRecordsProps = {
  id?: string
  selection?: { facultyID: number; requestKey: number }
  onChange?: () => void
}

export default function FacultyRecords({ id, selection, onChange }: FacultyRecordsProps) {
  const labelId = useId()
  const selectedId = selection?.facultyID
  const selectionRequest = selection?.requestKey
  const [selected, setSelected] = useState<Faculty | null>(null)
  const [draft, setDraft] = useState<FacultyInput>(emptyFaculty)
  const [lookupId, setLookupId] = useState('')
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('Loading faculty records…')
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    setBusy(true)
    setError('')
    setSelected(null)
    setDraft(emptyFaculty())
    setConfirmDelete(false)
    setMessage('Loading faculty records…')
    
  async function loadForm() {
    try {
      const [ faculty] = await Promise.all([
        selectedId === undefined
          ? Promise.resolve(undefined)
          : getFaculty(selectedId, controller.signal),
      ])

      if (controller.signal.aborted) return
      if (faculty) {
        selectFaculty(faculty)
        setMessage(`Retrieved faculty #${faculty.id} from the database.`)
      } else {
        setMessage('Faculty records loaded.')
      }
    } catch (error) {
      if (controller.signal.aborted) return
    
      setError(facultyError(error))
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

  function selectFaculty(faculty: Faculty) {
    setSelected(faculty)
    // Only writable fields belong in POST/PUT bodies; IDs and timestamps are server-owned.
    setDraft({
      employee_number: faculty.employee_number,
      first_name: faculty.first_name,
      last_name: faculty.last_name,
      email: faculty.email,
      isActive: faculty.is_active,
    })
    setLookupId(String(faculty.id))
    setConfirmDelete(false)
  }

  // Each action supplies its API call. This helper handles the shared UI steps:
  // show progress, await the action, display errors, and enable the form again.
  async function runFacultyAction(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setError('')
    setMessage('Working…')
    try {
      await action()
    } catch (error) {
      setError(facultyError(error))
      setMessage('')
    } finally {
      setBusy(false)
    }
  }

  function newFaculty() {
    setSelected(null)
    setDraft(emptyFaculty())
    setConfirmDelete(false)
    setError('')
    setMessage('Enter a new fictional faculty.')
  }

  async function retrieve(id: number) {
    await runFacultyAction(async () => {
      // Clear stale details so a failed lookup cannot display the previous student.
      setSelected(null)
      setDraft(emptyFaculty())
      setConfirmDelete(false)
      const faculty = await getFaculty(id)
      selectFaculty(faculty)
      setMessage(`Retrieved faculty #${faculty.id} from the database.`)
    })
  }

  async function handleLookup(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    await retrieve(Number(lookupId))
  }

  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    await runFacultyAction(async () => {
      let saved: Faculty
      if (selected) {
        saved = await updateFaculty(selected.id, draft)
      } else {
        saved = await createFaculty(draft)
      }
      selectFaculty(saved)
      onChange?.()
      setMessage(`${selected ? 'Updated' : 'Created'} faculty #${saved.id}. Retrieve by ID to read it again.`)
    })
  }

  async function remove() {
    if (!selected) return
    const id = selected.id
    await runFacultyAction(async () => {
      await deleteFaculty(id)
      onChange?.()
      setSelected(null)
      setDraft(emptyFaculty())
      setConfirmDelete(false)
      setMessage(`Deleted faculty #${id}. Retrieve by ID to verify it no longer exists.`)
    })
  }

  return (
    <section id={id} className="dashboard-card student-records" aria-labelledby={`${labelId}-records-heading`} tabIndex={-1}>
      <div className="records-heading-row">
        <div><h2 id={`${labelId}-records-heading`}>Faculty records</h2><p>Create, retrieve, edit, and delete fictional faculty records.</p></div>
      </div>
      <p role="status" aria-live="polite">{message}</p>
      {error && <p role="alert" className="field-error">{error}</p>}

      <form className="records-lookup" onSubmit={handleLookup}>
        <label htmlFor={`${labelId}-record-lookup-id`}>Faculty record ID</label>
        <input id={`${labelId}-record-lookup-id`} type="number" required min="1" max="2147483647" step="1"
          value={lookupId} disabled={busy} onChange={(event) => setLookupId(event.target.value)} />
        <button disabled={busy} type="submit">Retrieve by ID</button>
      </form>

      <h3>{selected ? `Edit faculty #${selected.id}` : 'New faculty'}</h3>
      {selected && <dl className="records-saved" aria-label="Saved faculty details">
        <div><dt>Saved name</dt><dd>{selected.first_name} {selected.last_name}</dd></div>
        <div><dt>Saved email</dt><dd>{selected.email}</dd></div>
        <div><dt>Saved status</dt><dd>{selected.is_active ? 'Active' : 'Inactive'}</dd></div>
      </dl>}
      <form onSubmit={save}>
        <fieldset disabled={busy}>
          <legend>Faculty information</legend>
          <div className="records-fields">
            <label htmlFor={`${labelId}-record-number`}>Employee number<input id={`${labelId}-record-number`} required maxLength={20} pattern="[A-Za-z0-9][A-Za-z0-9-]{0,19}" value={draft.employee_number}
              onChange={(event) => setDraft({ ...draft, employee_number: event.target.value })} /></label>
            <label htmlFor={`${labelId}-record-first`}>First name<input id={`${labelId}-record-first`} required maxLength={60} value={draft.first_name}
              onChange={(event) => setDraft({ ...draft, first_name: event.target.value })} /></label>
            <label htmlFor={`${labelId}-record-last`}>Last name<input id={`${labelId}-record-last`} required maxLength={60} value={draft.last_name}
              onChange={(event) => setDraft({ ...draft, last_name: event.target.value })} /></label>
            <label htmlFor={`${labelId}-record-email`}>Email<input id={`${labelId}-record-email`} type="email" required maxLength={254} value={draft.email}
              onChange={(event) => setDraft({ ...draft, email: event.target.value })} /></label>
            <label className="records-checkbox" htmlFor={`${labelId}-record-active`}><input id={`${labelId}-record-active`} type="checkbox" checked={draft.isActive}
              onChange={(event) => setDraft({ ...draft, isActive: event.target.checked })} />Active employee</label>
          </div>
          <div className="records-actions">
            <button type="submit">{selected ? 'Save changes' : 'Create faculty'}</button>
            {selected && <button type="button" onClick={newFaculty}>New faculty</button>}
            {selected && !confirmDelete && <button type="button" className="records-delete" onClick={() => setConfirmDelete(true)}>Delete record</button>}
          </div>
          {confirmDelete && selected && <div className="records-confirm">
            <p>Delete faculty #{selected.id}, {selected.first_name} {selected.last_name}? This permanently removes the record.</p>
            <div className="records-actions"><button type="button" className="records-delete" onClick={remove}>Confirm delete</button>
              <button type="button" onClick={() => setConfirmDelete(false)}>Cancel delete</button></div>
          </div>}
        </fieldset>
      </form>
    </section>
  )
}