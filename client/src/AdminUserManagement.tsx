import { useEffect, useState } from 'react'
import axios from 'axios'

type DirectoryEntry = {
  recordType: 'Account' | 'Student record'
  recordID: string
  displayName: string
  role: string
  status: string
  referenceID: string | null
}

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL
  || `${window.location.protocol}//${window.location.hostname}:3000`

function AdminUserManagement() {
  const [users, setUsers] = useState<DirectoryEntry[]>([])
  const [search, setSearch] = useState('')
  const [role, setRole] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadUsers() {
      try {
        const response = await axios.get<{ users: DirectoryEntry[] }>(
          `${apiBaseUrl.replace(/\/$/, '')}/api/admin/users`,
          { signal: controller.signal, withCredentials: true },
        )
        setUsers(response.data.users)
      } catch {
        if (!controller.signal.aborted) setError('Unable to load users.')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void loadUsers()
    return () => controller.abort()
  }, [])

  const normalizedSearch = search.trim().toLowerCase()
  const visibleUsers = users.filter((user) => {
    const matchesRole = !role || user.role === role
    const searchableText = [
      user.recordType,
      user.recordID,
      user.displayName,
      user.role,
      user.status,
      user.referenceID,
    ].filter(Boolean).join(' ').toLowerCase()

    return matchesRole && searchableText.includes(normalizedSearch)
  })

  return (
    <section id="user-management" className="dashboard-card" aria-labelledby="user-management-heading" tabIndex={-1}>
      <h2 id="user-management-heading">User Management</h2>

      <label htmlFor="user-management-search">Search users and students</label>
      <input
        id="user-management-search"
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />

      <label htmlFor="user-management-role">Filter by role</label>
      <select
        id="user-management-role"
        value={role}
        onChange={(event) => setRole(event.target.value)}
      >
        <option value="">All roles</option>
        <option value="admin">Admin</option>
        <option value="faculty">Faculty</option>
        <option value="student">Student</option>
      </select>

      {loading && <p>Loading users...</p>}
      {error && <p role="alert">{error}</p>}

      {!loading && !error && (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Record type</th>
                <th scope="col">Name / username</th>
                <th scope="col">Role</th>
                <th scope="col">Status</th>
                <th scope="col">ID</th>
              </tr>
            </thead>
            <tbody>
              {visibleUsers.map((user) => (
                <tr key={`${user.recordType}-${user.recordID}`}>
                  <td>{user.recordType}</td>
                  <td>{user.displayName}</td>
                  <td>{user.role}</td>
                  <td>{user.status}</td>
                  <td>{user.referenceID ?? user.recordID}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {visibleUsers.length === 0 && <p>No matching records.</p>}
        </div>
      )}
    </section>
  )
}

export default AdminUserManagement