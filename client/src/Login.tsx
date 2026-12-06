import { useState, type SubmitEvent } from 'react'

type LoginProps = {
  busy: boolean
  error: string
  onLogin: (email: string, password: string) => Promise<void>
}

export default function Login({ busy, error, onLogin }: LoginProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    await onLogin(email, password)
  }

  return (
    <main className="auth-page" aria-labelledby="login-title">
      <form className="auth-form" onSubmit={submit}>
        <p className="eyebrow">SPJC secure access</p>
        <h1 id="login-title">Sign in</h1>
        <p>Use your local SPJC account to continue.</p>
        {error && <p className="field-error" role="alert">{error}</p>}
        <label htmlFor="login-email">Email</label>
        <input id="login-email" type="email" autoComplete="username" required maxLength={254}
          value={email} onChange={(event) => setEmail(event.target.value)} disabled={busy} />
        <label htmlFor="login-password">Password</label>
        <input id="login-password" type="password" autoComplete="current-password" required
          value={password} onChange={(event) => setPassword(event.target.value)} disabled={busy} />
        <button type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  )
}