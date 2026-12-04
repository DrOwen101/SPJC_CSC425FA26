import { useCallback, useEffect, useState, type FormEvent, type JSX } from 'react'
import axios from 'axios'

interface AdminAccount {
  accountId: number
  displayName: string
  email: string
  role: 'student' | 'faculty' | 'admin'
  status: 'active' | 'suspended'
  createdAt: string
}

const apiBaseUrl =
  import.meta.env.VITE_API_BASE_URL ||
  `${window.location.protocol}//${window.location.hostname}:3000`

function AdminAccountsCard({ adminKey }: { adminKey: string }): JSX.Element {
  const [accounts, setAccounts] = useState<AdminAccount[]>([])
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<AdminAccount['role']>('student')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(true)

  const loadAccounts = useCallback(async () => {
    setError('')
    setIsLoading(true)
    try {
      const response = await axios.get<AdminAccount[]>(
        `${apiBaseUrl.replace(/\/$/, '')}/api/admin/accounts`,
        { headers: { 'x-admin-key': adminKey } }
      )
      setAccounts(response.data)
    } catch (requestError: unknown) {
      setError(
        axios.isAxiosError(requestError) && requestError.response?.status === 403
          ? 'Administrator access was rejected. Check the configured key.'
          : 'Unable to load the account directory.'
      )
    } finally {
      setIsLoading(false)
    }
  }, [adminKey])

  useEffect(() => {
    void loadAccounts()
  }, [loadAccounts])

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    try {
      const response = await axios.post<AdminAccount>(
        `${apiBaseUrl.replace(/\/$/, '')}/api/admin/accounts`,
        { displayName, email, role },
        { headers: { 'x-admin-key': adminKey } }
      )
      setAccounts((current) => [...current, response.data].sort((a, b) => a.displayName.localeCompare(b.displayName)))
      setDisplayName('')
      setEmail('')
      setRole('student')
    } catch (requestError: unknown) {
      setError(
        axios.isAxiosError(requestError)
          ? requestError.response?.data?.message || 'Unable to create account.'
          : 'Unable to create account.'
      )
    }
  }

  async function updateAccount(account: AdminAccount, changes: Pick<AdminAccount, 'role' | 'status'>) {
    setError('')
    try {
      const response = await axios.patch<AdminAccount>(
        `${apiBaseUrl.replace(/\/$/, '')}/api/admin/accounts/${account.accountId}`,
        changes,
        { headers: { 'x-admin-key': adminKey } }
      )
      setAccounts((current) =>
        current.map((item) => item.accountId === account.accountId ? response.data : item)
      )
    } catch (requestError: unknown) {
      setError(
        axios.isAxiosError(requestError)
          ? requestError.response?.data?.message || 'Unable to update account.'
          : 'Unable to update account.'
      )
    }
  }

  return (
    <section id="user-management" className="dashboard-card" aria-labelledby="accounts-heading" tabIndex={-1}>
      <h2 id="accounts-heading">Account Directory</h2>
      <p>Register campus account records and maintain their directory roles and status.</p>
      <p className="field-help">This directory does not create login credentials or control sign-in.</p>

      <form className="gpa-form" onSubmit={handleAdd}>
        <label htmlFor="account-name">Display name</label>
        <div className="gpa-entry-row">
          <input id="account-name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} required maxLength={120} />
          <input
            type="email"
            aria-label="Account email"
            placeholder="name@example.edu"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <select aria-label="Account role" value={role} onChange={(event) => setRole(event.target.value as AdminAccount['role'])}>
            <option value="student">Student</option>
            <option value="faculty">Faculty</option>
            <option value="admin">Admin</option>
          </select>
          <button type="submit">Add account</button>
        </div>
      </form>

      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="grade-list-area">
        <h3>Campus accounts</h3>
        {isLoading ? <p role="status">Loading accounts…</p> : accounts.length === 0 ? (
          <p role="status">No account records yet.</p>
        ) : (
          <ul className="detail-list">
            {accounts.map((account) => (
              <li key={account.accountId}>
                <strong>{account.displayName}</strong> · {account.email}
                <div className="gpa-entry-row">
                  <label>
                    Role
                    <select
                      value={account.role}
                      onChange={(event) => void updateAccount(account, {
                        role: event.target.value as AdminAccount['role'],
                        status: account.status,
                      })}
                    >
                      <option value="student">Student</option>
                      <option value="faculty">Faculty</option>
                      <option value="admin">Admin</option>
                    </select>
                  </label>
                  <label>
                    Status
                    <select
                      value={account.status}
                      onChange={(event) => void updateAccount(account, {
                        role: account.role,
                        status: event.target.value as AdminAccount['status'],
                      })}
                    >
                      <option value="active">Active</option>
                      <option value="suspended">Suspended</option>
                    </select>
                  </label>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

export default AdminAccountsCard
