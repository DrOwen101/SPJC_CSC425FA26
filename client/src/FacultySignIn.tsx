import { useState, type SubmitEvent } from 'react'
import { errorMessage } from './apiClient'
import { signIn, signOut, type SignedInUser } from './facultyApi'

type FacultySignInProps = {
  user: SignedInUser | null
  onChange: (user: SignedInUser | null) => void
  // Lab 13: the Admin Page reuses this card. `prefix` keeps its element ids
  // unique and `accountLabel` names the account type it asks for.
  prefix?: string
  accountLabel?: string
}

// Lab 12: demo sign-in. The server checks the token on every faculty request,
// so this card only decides what the interface shows.
function FacultySignIn({ user, onChange, prefix = 'faculty', accountLabel = 'Faculty' }: FacultySignInProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleSignIn(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      onChange(await signIn(email, password))
      setPassword('')
    } catch (requestError) {
      setError(errorMessage(requestError))
    } finally {
      setBusy(false)
    }
  }

  async function handleSignOut() {
    setBusy(true)
    try {
      await signOut()
    } finally {
      onChange(null)
      setBusy(false)
    }
  }

  return (
    <section id={`${prefix}-sign-in`} className="dashboard-card faculty-card faculty-wide" aria-labelledby={`${prefix}-sign-in-heading`} tabIndex={-1}>
      <h2 id={`${prefix}-sign-in-heading`}>Sign In</h2>
      {user ? (
        <div className="faculty-row">
          <p role="status">Signed in as <strong>{user.name}</strong> ({user.role}).</p>
          <button type="button" onClick={handleSignOut} disabled={busy}>Sign out</button>
        </div>
      ) : (
        <form className="faculty-form" onSubmit={handleSignIn} noValidate>
          <p>{accountLabel} features need {/^[aeiou]/i.test(accountLabel) ? 'an' : 'a'} {accountLabel.toLowerCase()} account. Demo accounts are listed in server/db/README.md.</p>
          <label htmlFor={`${prefix}-email`}>Email</label>
          <input id={`${prefix}-email`} type="email" autoComplete="username" value={email}
            onChange={(event) => setEmail(event.target.value)} />
          <label htmlFor={`${prefix}-password`}>Password</label>
          <input id={`${prefix}-password`} type="password" autoComplete="current-password" value={password}
            onChange={(event) => setPassword(event.target.value)} />
          <button type="submit" disabled={busy}>Sign in</button>
          {error && <p className="faculty-error" role="alert">{error}</p>}
        </form>
      )}
    </section>
  )
}

export default FacultySignIn
