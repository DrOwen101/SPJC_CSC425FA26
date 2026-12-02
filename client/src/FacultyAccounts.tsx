import { useEffect, useId, useState, type FormEvent } from 'react'
import {
    adminError, createFaculty, listFaculty, setFacultyActive,
    type FacultyAccount, type NewFaculty,
} from './adminApi'

const blank: NewFaculty = { firstName: '', lastName: '', email: '', passcode: '' }

type Props = { refreshKey: number; onChanged: () => void }

export default function FacultyAccounts({ refreshKey, onChanged }: Props) {
    const labelId = useId()
    const [accounts, setAccounts] = useState<FacultyAccount[]>([])
    const [form, setForm] = useState<NewFaculty>(blank)
    const [busy, setBusy] = useState(false)
    const [message, setMessage] = useState('')
    const [error, setError] = useState('')

    useEffect(() => {
        setError('')
        let active = true
        listFaculty()
            .then((rows) => { if (active) setAccounts(rows) })
            .catch((requestError) => { if (active) setError(adminError(requestError)) })
        return () => { active = false }
    }, [refreshKey])

    async function run(action: () => Promise<string>) {
        setBusy(true)
        setError('')
        setMessage('')
        try {
            setMessage(await action())
            onChanged()
        } catch (requestError) {
            setError(adminError(requestError))
        } finally {
            setBusy(false)
        }
    }

    function handleCreate(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        void run(async () => {
            await createFaculty(form)
            setForm(blank)
            return `Created faculty account for ${form.email.trim().toLowerCase()}.`
        })
    }

    function handleToggle(account: FacultyAccount) {
        void run(async () => {
            await setFacultyActive(account.id, !account.isActive)
            return `${account.isActive ? 'Deactivated' : 'Reactivated'} ${account.email}.`
        })
    }

    return (
        <section id="user-management" className="dashboard-card faculty-card" aria-labelledby={`${labelId}-heading`} tabIndex={-1}>
            <h2 id={`${labelId}-heading`}>Faculty accounts</h2>
            <p>Create faculty accounts and turn access on or off. A deactivated account cannot sign in.</p>

            <form onSubmit={handleCreate}>
                <div className="faculty-form-row">
                    <div>
                        <label htmlFor={`${labelId}-first`}>First name</label>
                        <input id={`${labelId}-first`} required maxLength={60} value={form.firstName}
                            onChange={(event) => setForm({ ...form, firstName: event.target.value })} />
                    </div>
                    <div>
                        <label htmlFor={`${labelId}-last`}>Last name</label>
                        <input id={`${labelId}-last`} required maxLength={60} value={form.lastName}
                            onChange={(event) => setForm({ ...form, lastName: event.target.value })} />
                    </div>
                    <div>
                        <label htmlFor={`${labelId}-email`}>Email</label>
                        <input id={`${labelId}-email`} type="email" required maxLength={254} value={form.email}
                            onChange={(event) => setForm({ ...form, email: event.target.value })} />
                    </div>
                    <div>
                        <label htmlFor={`${labelId}-passcode`}>Starting passcode (8+ characters)</label>
                        <input id={`${labelId}-passcode`} type="password" required minLength={8} maxLength={72}
                            autoComplete="new-password" value={form.passcode}
                            onChange={(event) => setForm({ ...form, passcode: event.target.value })} />
                    </div>
                    <button type="submit" disabled={busy}>Create account</button>
                </div>
            </form>

            <p role="status">{message}</p>
            {error && <p role="alert" className="field-error">{error}</p>}

            <div className="faculty-table-scroll">
                <table>
                    <caption>{accounts.length} faculty accounts</caption>
                    <thead>
                        <tr>
                            <th scope="col">Name</th><th scope="col">Email</th><th scope="col">Status</th>
                            <th scope="col">Sections</th><th scope="col">Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {accounts.map((account) => (
                            <tr key={account.id}>
                                <td>{account.firstName} {account.lastName}</td>
                                <td>{account.email}</td>
                                <td>{account.isActive ? 'Active' : 'Inactive'}</td>
                                <td>{account.sectionCount}</td>
                                <td>
                                    <button type="button" disabled={busy} onClick={() => handleToggle(account)}>
                                        {account.isActive ? 'Deactivate' : 'Reactivate'}
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </section>
    )
}