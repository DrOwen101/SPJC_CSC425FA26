import { useEffect, useId, useState } from 'react'
import { listFaculty,facultyError, type Faculty } from './facultyAPI'

type AllFacultyProp = {
  id?: string
  refreshKey?: number
  onSelect?: (employeeID: number) => void
}


export default function AllFaculty({ id, refreshKey = 0, onSelect }: AllFacultyProp) {
  const labelId = useId()
  const [faculty, setFaculty] = useState<Faculty[]>([])
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [refreshCount, setRefreshCount] = useState(0)
  const [page, setPage] = useState(0)
  const pageSize = 5
  const lastPage = Math.max(0, Math.ceil(faculty.length / pageSize) - 1)
  const visiblePage = Math.min(page, lastPage)
  const visibleStudents = faculty.slice(visiblePage * pageSize, (visiblePage + 1) * pageSize)

  useEffect(() => {
    const controller = new AbortController()
    setBusy(true)
    setError('')
    // Define an async function inside the effect so the effect can return cleanup.
    async function loadFaculty() {
      try {
        const records = await listFaculty(controller.signal)
        if (controller.signal.aborted) return

        // Updating state tells React to display the returned faculty.
        setFaculty(records)
      } catch (error) {
        if (controller.signal.aborted) return

        setFaculty([])
        setError(facultyError(error))
      } finally {
        if (!controller.signal.aborted) {
          setBusy(false)
        }
      }
    }

    // Start the request. loadStudents handles any errors in its catch block.
    void loadFaculty()

    // Cancel an old request when refreshing or leaving this component.
    return () => controller.abort()
  }, [refreshKey, refreshCount])

  let statusMessage = 'Faculty records loaded.'
  if (busy) {
    statusMessage = 'Loading faculty records…'
  } else if (error) {
    statusMessage = ''
  }

  return (
    <section id={id} className="dashboard-card all-students" aria-labelledby={`${labelId}-heading`} tabIndex={-1}>
      <details className="records-list" open>
        <summary><h2 id={`${labelId}-heading`}>All faculty ({faculty.length})</h2></summary>
        <div className="all-students-content">
          <button type="button" disabled={busy} onClick={() => setRefreshCount((count) => count + 1)}>Refresh list</button>
          <p role="status">{statusMessage}</p>
          {error && <p role="alert" className="field-error">{error}</p>}
          <div className="records-table-scroll" role="region" aria-label="Saved faculty records" tabIndex={0}>
            <table>
              <caption>{faculty.length} saved faculty records</caption>
              <thead>
                <tr>
                  <th scope="col">ID</th>
                  <th scope="col">Faculty</th>
                  <th scope="col">Status</th>
                  {onSelect && <th scope="col">Action</th>}
                </tr>
              </thead>
              <tbody>
                {visibleStudents.map((faculty) => (
                  <tr key={faculty.id}>
                    <td>{faculty.id}</td>
                    <td>
                      {faculty.first_name} {faculty.last_name}
                      <br />
                      <small>{faculty.email}</small>
                    </td>
                    <td>{faculty.is_active ? 'Active' : 'Inactive'}</td>
                    {onSelect && (
                      <td>
                        <button
                          type="button"
                          disabled={busy}
                          aria-label={`View faculty ${faculty.id}`}
                          onClick={() => onSelect(faculty.id)}
                        >
                          View
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            {!busy && !error && faculty.length === 0 && <p>No faculty records found.</p>}
          </div>
          <nav className="records-actions" aria-label="Faculty records pages">
            <button type="button" disabled={busy || visiblePage === 0} onClick={() => setPage(visiblePage - 1)}>Previous</button>
            <span>Page {visiblePage + 1} of {lastPage + 1}</span>
            <button type="button" disabled={busy || visiblePage === lastPage} onClick={() => setPage(visiblePage + 1)}>Next</button>
          </nav>
        </div>
      </details>
    </section>
  )
}