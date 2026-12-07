import { useState, type SubmitEvent } from 'react'
import axios from 'axios'
import AlertsPanel from './AlertsPanel'
import { dashboardApi } from './dashboardApi'

function AdminAlerts() {
  const [message, setMessage] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [statusMessage, setStatusMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [isPublishing, setIsPublishing] = useState(false)

  async function publishAlert(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setStatusMessage('')
    setErrorMessage('')
    setIsPublishing(true)

    try {
      await dashboardApi.post('/api/admin/alerts', { message })
      setMessage('')
      setStatusMessage('Alert published to the student, faculty, and admin dashboards.')
      setRefreshKey((currentKey) => currentKey + 1)
    } catch (error) {
      if (axios.isAxiosError<{ error?: string }>(error)) {
        setErrorMessage(error.response?.data?.error || 'Unable to publish this alert.')
      } else {
        setErrorMessage('Unable to publish this alert.')
      }
    } finally {
      setIsPublishing(false)
    }
  }

  return (
    <section id="admin-alerts" className="dashboard-card" aria-labelledby="admin-alerts-heading" tabIndex={-1}>
      <h2 id="admin-alerts-heading">Campus Alerts</h2>
      <p>Publish a message for everyone using the student, faculty, or admin dashboard.</p>
      <form className="admin-form" onSubmit={publishAlert}>
        <label htmlFor="admin-alert-message">Message</label>
        <textarea
          id="admin-alert-message"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          maxLength={500}
          rows={4}
          required
        />
        <p className="field-help">Up to 500 characters. Dashboards check for new alerts every 30 seconds.</p>
        <button type="submit" disabled={isPublishing}>
          {isPublishing ? 'Publishing…' : 'Publish alert'}
        </button>
      </form>
      {statusMessage && <p role="status">{statusMessage}</p>}
      {errorMessage && <p className="field-error" role="alert">{errorMessage}</p>}
      <h3>Recent alerts</h3>
      <AlertsPanel refreshKey={refreshKey} canManage />
    </section>
  )
}

export default AdminAlerts
