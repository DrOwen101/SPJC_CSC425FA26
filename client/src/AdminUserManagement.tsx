import { useCallback, useEffect, useState, type SubmitEvent } from 'react'
import axios from 'axios'
import { dashboardApi } from './dashboardApi'

type ManagedUser = {
  role: 'Student' | 'Faculty'
  userId: string
  displayName: string
  details: string
}

function isManagedUsersResponse(value: unknown): value is { users: ManagedUser[] } {
  if (!value || typeof value !== 'object' || !('users' in value) || !Array.isArray(value.users)) {
    return false
  }
  return value.users.every((user) =>
    user !== null
    && typeof user === 'object'
    && 'role' in user
    && (user.role === 'Student' || user.role === 'Faculty')
    && 'userId' in user
    && typeof user.userId === 'string'
    && 'displayName' in user
    && typeof user.displayName === 'string'
    && 'details' in user
    && typeof user.details === 'string',
  )
}

function AdminUserManagement() {
  const [users, setUsers] = useState<ManagedUser[]>([])
  const [role, setRole] = useState<'Student' | 'Faculty'>('Student')
  const [userId, setUserId] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [major, setMajor] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [statusMessage, setStatusMessage] = useState('')

  const loadUsers = useCallback(async () => {
    setErrorMessage('')
    try {
      const response = await dashboardApi.get<unknown>('/api/admin/users')
      if (!isManagedUsersResponse(response.data)) {
        throw new Error('The user service returned unexpected data.')
      }
      setUsers(response.data.users)
    } catch (error) {
      if (axios.isAxiosError<{ error?: string }>(error)) {
        setErrorMessage(error.response?.data?.error || 'Unable to load users.')
      } else {
        setErrorMessage(error instanceof Error ? error.message : 'Unable to load users.')
      }
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadUsers()
  }, [loadUsers])

  async function addUser(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage('')
    setStatusMessage('')
    setIsSaving(true)

    const user = role === 'Student'
      ? { role, userId, firstName, lastName, major }
      : { role, userId, displayName }

    try {
      await dashboardApi.post('/api/admin/users', user)
      setUserId('')
      setFirstName('')
      setLastName('')
      setMajor('')
      setDisplayName('')
      setStatusMessage(`${role} record added.`)
      await loadUsers()
    } catch (error) {
      if (axios.isAxiosError<{ error?: string }>(error)) {
        setErrorMessage(error.response?.data?.error || 'Unable to add this user.')
      } else {
        setErrorMessage('Unable to add this user.')
      }
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <section id="user-management" className="dashboard-card" aria-labelledby="user-management-heading" tabIndex={-1}>
      <h2 id="user-management-heading">User Management</h2>
      <p>View the student and faculty directory or add a new directory record.</p>
      <p className="field-help">Adding a record does not create sign-in credentials. Faculty access is configured separately.</p>

      <form className="admin-form" onSubmit={addUser}>
        <label htmlFor="managed-user-role">User type</label>
        <select
          id="managed-user-role"
          value={role}
          onChange={(event) => setRole(event.target.value as 'Student' | 'Faculty')}
        >
          <option value="Student">Student</option>
          <option value="Faculty">Faculty</option>
        </select>

        <label htmlFor="managed-user-id">{role} ID</label>
        <input
          id="managed-user-id"
          value={userId}
          onChange={(event) => setUserId(event.target.value)}
          maxLength={role === 'Student' ? 4 : 30}
          required
        />

        {role === 'Student' ? (
          <>
            <label htmlFor="managed-user-first-name">First name</label>
            <input id="managed-user-first-name" value={firstName} onChange={(event) => setFirstName(event.target.value)} maxLength={100} required />
            <label htmlFor="managed-user-last-name">Last name</label>
            <input id="managed-user-last-name" value={lastName} onChange={(event) => setLastName(event.target.value)} maxLength={100} required />
            <label htmlFor="managed-user-major">Major</label>
            <input id="managed-user-major" value={major} onChange={(event) => setMajor(event.target.value)} maxLength={100} required />
          </>
        ) : (
          <>
            <label htmlFor="managed-faculty-name">Display name</label>
            <input id="managed-faculty-name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={100} required />
          </>
        )}

        <button type="submit" disabled={isSaving}>
          {isSaving ? 'Saving…' : 'Add user record'}
        </button>
      </form>
      {statusMessage && <p role="status">{statusMessage}</p>}
      {errorMessage && <p className="field-error" role="alert">{errorMessage}</p>}

      <h3>Directory</h3>
      {isLoading ? (
        <p role="status">Loading users…</p>
      ) : users.length === 0 ? (
        <p>No student or faculty records found.</p>
      ) : (
        <ul className="admin-user-list">
          {users.map((user) => (
            <li key={`${user.role}-${user.userId}`}>
              <strong>{user.displayName}</strong>
              <span>{user.role} · ID {user.userId}</span>
              {user.role === 'Student' && <span>{user.details}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default AdminUserManagement
