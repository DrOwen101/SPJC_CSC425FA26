import { useEffect, useId, useState } from 'react'
import { listUserRecords, userRecordsError, type AllUsers } from './AllUsersAPI'

type AllUsersProps = {
  id?: string
  refreshKey?: number
}

// Works on its own. A parent can optionally connect View to a record editor
// and change refreshKey after saving or deleting a student elsewhere.
export default function AllUsers({ id, refreshKey = 0 }: AllUsersProps) {
  const labelId = useId()
  const [users, setUsers] = useState<AllUsers[]>([])
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [refreshCount, setRefreshCount] = useState(0)
  const [page, setPage] = useState(0)
  const pageSize = 5
  const lastPage = Math.max(0, Math.ceil(users.length / pageSize) - 1)
  const visiblePage = Math.min(page, lastPage)
  const visibleStudents = users.slice(visiblePage * pageSize, (visiblePage + 1) * pageSize)

  useEffect(() => {
    const controller = new AbortController()
    setBusy(true)
    setError('')
    // Define an async function inside the effect so the effect can return cleanup.
    async function loadAllUsers() {
      try {
        const records = await listUserRecords(controller.signal)
        if (controller.signal.aborted) return

        // Updating state tells React to display the returned students.
        setUsers(records)
      } catch (error) {
        if (controller.signal.aborted) return

        setUsers([])
        setError(userRecordsError(error))
      } finally {
        if (!controller.signal.aborted) {
          setBusy(false)
        }
      }
    }

    // Start the request. loadStudents handles any errors in its catch block.
    void loadAllUsers()

    // Cancel an old request when refreshing or leaving this component.
    return () => controller.abort()
  }, [refreshKey, refreshCount])

  let statusMessage = 'All user records loaded.'
  if (busy) {
    statusMessage = 'Loading user records…'
  } else if (error) {
    statusMessage = ''
  }

  return (
    <section id={id} className="dashboard-card all-students" aria-labelledby={`${labelId}-heading`} tabIndex={-1}>
      <details className="records-list" open>
        <summary><h2 id={`${labelId}-heading`}>User Management ({users.length})</h2></summary>
        <div className="all-students-content">
          <button type="button" disabled={busy} onClick={() => setRefreshCount((count) => count + 1)}>Refresh list</button>
          <p role="status">{statusMessage}</p>
          {error && <p role="alert" className="field-error">{error}</p>}
          <div className="records-table-scroll" role="region" aria-label="Saved user records" tabIndex={0}>
            <table>
              <caption>{users.length} saved user records</caption>
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Role</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {visibleStudents.map((user) => (
                  <tr key={user.name}>
                    <td>{user.name}</td>
                    <td>{user.role}</td>
                    <td>{user.isActive ? 'Active' : 'Inactive'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!busy && !error && users.length === 0 && <p>No user records found.</p>}
          </div>
          <nav className="records-actions" aria-label="User records pages">
            <button type="button" disabled={busy || visiblePage === 0} onClick={() => setPage(visiblePage - 1)}>Previous</button>
            <span>Page {visiblePage + 1} of {lastPage + 1}</span>
            <button type="button" disabled={busy || visiblePage === lastPage} onClick={() => setPage(visiblePage + 1)}>Next</button>
          </nav>
        </div>
      </details>
    </section>
  )
}