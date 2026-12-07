import { useEffect, useState } from 'react'
import { errorMessage } from './apiClient'
import { listUsers, setUserActive, type AdminUser } from './adminApi'

type UserManagementProps = { currentUserId: number }

// Lab 13 new feature 1 (design: "User Management"): every sign-in account with
// its role and status. Deactivating an account ends its sessions on the server.
function UserManagement({ currentUserId }: UserManagementProps) {
  const [users, setUsers] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [savingId, setSavingId] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const [saveError, setSaveError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let current = true
    setLoading(true)
    setError('')
    listUsers()
      .then((rows) => { if (current) setUsers(rows) })
      .catch((requestError) => { if (current) setError(errorMessage(requestError)) })
      .finally(() => { if (current) setLoading(false) })
    return () => { current = false }
  }, [reloadKey])

  async function toggle(user: AdminUser) {
    setSavingId(user.id)
    setMessage('')
    setSaveError('')
    try {
      const saved = await setUserActive(user.id, !user.isActive)
      setMessage(saved.user.isActive
        ? `Activated. ${user.name} can sign in again.`
        : `Deactivated. ${user.name} can no longer sign in. ${saved.endedSessions} active ${saved.endedSessions === 1 ? 'session was' : 'sessions were'} ended.`)
      // Reload so the table shows the stored status and session counts.
      setReloadKey((key) => key + 1)
    } catch (requestError) {
      setSaveError(errorMessage(requestError))
    } finally {
      setSavingId(null)
    }
  }

  return (
    <section id="user-management" className="dashboard-card faculty-card faculty-wide" aria-labelledby="user-management-heading" tabIndex={-1}>
      <h2 id="user-management-heading">User Management</h2>
      {loading && <p role="status">Loading accounts…</p>}
      {error && <p className="faculty-error" role="alert">{error}</p>}
      {message && <p className="faculty-status" role="status">{message}</p>}
      {saveError && <p className="faculty-error" role="alert">{saveError}</p>}
      {!error && users.length > 0 && (
        <div className="faculty-table-wrap">
          <table>
            <caption>{users.length} accounts</caption>
            <thead>
              <tr><th scope="col">Name</th><th scope="col">Sign-in email</th><th scope="col">Role</th><th scope="col">Status</th><th scope="col">Signed in now</th><th scope="col">Action</th></tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <th scope="row">{user.name}{user.id === currentUserId ? ' (you)' : ''}</th>
                  <td>{user.loginEmail}</td>
                  <td>{user.role}</td>
                  <td>{user.isActive ? 'Active' : 'Deactivated'}</td>
                  <td>{user.activeSessions}</td>
                  <td>
                    <button type="button" onClick={() => toggle(user)}
                      disabled={savingId !== null || (user.id === currentUserId && user.isActive)}
                      aria-label={`${user.isActive ? 'Deactivate' : 'Activate'} ${user.name}`}>
                      {savingId === user.id ? 'Saving…' : user.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export default UserManagement
