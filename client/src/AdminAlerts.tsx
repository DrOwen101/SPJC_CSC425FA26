import { useState, type FormEvent } from 'react'
import axios, { type AxiosInstance } from 'axios'

type Alert = {
  id: number
  title: string
  message: string
  createdAt: string
  resolvedAt: string | null
}

type Props = {
  api: AxiosInstance
  auth: { username: string; password: string }
}

export default function AdminAlerts({ api, auth }: Props) {
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [alerts, setAlerts] = useState<Alert[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  async function runAlertAction(action?: () => Promise<void>) {
    setBusy(true)
    setError('')
    setFeedback('')

    try {
      await action?.()
      const { data } = await api.get<{ alerts: Alert[] }>('/api/admin/alerts', { auth })
      setAlerts(data.alerts)
    } catch (requestError) {
      const detail = axios.isAxiosError<{ error?: string }>(requestError)
        ? requestError.response?.data?.error
        : undefined

      setError(detail || 'Unable to complete the alert request. Try refreshing the alerts.')
    } finally {
      setBusy(false)
    }
  }

  function createAlert(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    void runAlertAction(async () => {
      await api.post('/api/admin/alerts', {
        title: title.trim(),
        message: message.trim(),
      }, { auth })
      setTitle('')
      setMessage('')
      setFeedback('Alert created.')
    })
  }

  function resolveAlert(id: number) {
    void runAlertAction(async () => {
      await api.put(`/api/admin/alerts/${id}/resolve`, null, { auth })
      setFeedback('Alert marked resolved.')
    })
  }

  return (
    <section
      id="admin-alerts"
      className="dashboard-card"
      aria-labelledby="admin-alerts-heading"
      aria-busy={busy}
      tabIndex={-1}
    >
      <h2 id="admin-alerts-heading">Admin Alerts</h2>

      <form onSubmit={createAlert}>
        <fieldset disabled={busy}>
          <legend>Create an internal alert</legend>
          <p>
            <label htmlFor="alert-title">Title</label>{' '}
            <input
              id="alert-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={100}
              required
            />
          </p>
          <p>
            <label htmlFor="alert-message">Message</label><br />
            <textarea
              id="alert-message"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              maxLength={500}
              rows={3}
              required
            />
          </p>
          <button type="submit" disabled={!title.trim() || !message.trim()}>
            Create alert
          </button>
        </fieldset>
      </form>

      <p>
        <button type="button" onClick={() => void runAlertAction()} disabled={busy}>
          {busy ? 'Working…' : alerts === null ? 'Load alerts' : 'Refresh alerts'}
        </button>
      </p>
      {feedback && <p role="status">{feedback}</p>}
      {error && <p role="alert">{error}</p>}
      {alerts?.length === 0 && <p>No alerts have been created.</p>}
      {alerts && alerts.length > 0 && (
        <ul className="detail-list">
          {alerts.map((alert) => (
            <li key={alert.id}>
              <h3>{alert.title}</h3>
              <p>{alert.message}</p>
              <p>
                <strong>{alert.resolvedAt ? 'Resolved' : 'Open'}</strong>
                {' · '}
                <time dateTime={alert.resolvedAt ?? alert.createdAt}>
                  {new Date(alert.resolvedAt ?? alert.createdAt).toLocaleString()}
                </time>
              </p>
              {!alert.resolvedAt && (
                <button
                  type="button"
                  onClick={() => resolveAlert(alert.id)}
                  disabled={busy}
                  aria-label={`Mark ${alert.title} resolved`}
                >
                  Mark resolved
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}