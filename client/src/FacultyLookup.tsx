import { useId, useState, type SubmitEvent } from 'react'
import { facultyError, listFaculty, type Faculty } from './facultyAPI'

export default function FacultyLookup() {
  const labelId = useId()
  const [employeeNumber, setEmployeeNumber] = useState('')
  const [faculty, setFaculty] = useState<Faculty | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('Search faculty by employee number.')

  async function search(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const query = employeeNumber.trim().toUpperCase()
    if (!query) {
      setError('Enter an employee number.')
      setFaculty(null)
      return
    }

    setBusy(true)
    setError('')
    try {
      const records = await listFaculty()
      const match = records.find((record) => record.employee_number.toUpperCase() === query) ?? null
      setFaculty(match)
      setMessage(match ? 'Faculty record found.' : 'No faculty record matches that employee number.')
    } catch (requestError) {
      setFaculty(null)
      setError(facultyError(requestError))
      setMessage('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="dashboard-card" aria-labelledby={`${labelId}-heading`}>
      <h2 id={`${labelId}-heading`}>Faculty lookup</h2>
      <p role="status">{message}</p>
      {error && <p role="alert" className="field-error">{error}</p>}
      <form onSubmit={search} noValidate>
        <label htmlFor={`${labelId}-employee-number`}>Employee number</label>
        <div className="transcript-card-controls">
          <input
            id={`${labelId}-employee-number`}
            value={employeeNumber}
            onChange={(event) => setEmployeeNumber(event.target.value)}
            autoComplete="off"
          />
          <button type="submit" disabled={busy}>{busy ? 'Searching…' : 'Search'}</button>
        </div>
      </form>
      {faculty && (
        <dl className="records-saved" aria-label="Faculty details">
          <div><dt>Name</dt><dd>{faculty.first_name} {faculty.last_name}</dd></div>
          <div><dt>Employee number</dt><dd>{faculty.employee_number}</dd></div>
          <div><dt>Email</dt><dd>{faculty.email}</dd></div>
          <div><dt>Status</dt><dd>{faculty.is_active ? 'Active' : 'Inactive'}</dd></div>
        </dl>
      )}
    </section>
  )
}