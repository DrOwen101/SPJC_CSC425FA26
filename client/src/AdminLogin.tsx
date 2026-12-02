import { useState, type FormEvent } from 'react'
import { adminError, adminLogin, type AdminProfile } from './adminApi'

export default function AdminLogin({ onSignedIn }: { onSignedIn: (admin: AdminProfile) => void }) {
    const [email, setEmail] = useState('')
    const [passcode, setPasscode] = useState('')
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        setBusy(true)
        setError('')
        try {
            onSignedIn(await adminLogin(email, passcode))
        } catch (requestError) {
            setError(adminError(requestError))
            setBusy(false)
        }
    }

    return (
        <section className="dashboard-card faculty-card" aria-labelledby="admin-login-heading">
            <h2 id="admin-login-heading">Administrator sign-in</h2>
            <p>These features are for administrators only. The server checks your sign-in on every request.</p>
            <form onSubmit={handleSubmit}>
                <div className="faculty-form-row">
                    <div>
                        <label htmlFor="admin-email">Email</label>
                        <input id="admin-email" type="email" required value={email} autoComplete="off"
                            onChange={(event) => setEmail(event.target.value)} />
                    </div>
                    <div>
                        <label htmlFor="admin-passcode">Passcode</label>
                        <input id="admin-passcode" type="password" required value={passcode} autoComplete="off"
                            onChange={(event) => setPasscode(event.target.value)} />
                    </div>
                    <button type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
                </div>
            </form>
            {error && <p role="alert" className="field-error">{error}</p>}
        </section>
    )
}