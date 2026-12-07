import {useEffect, useState, type FormEvent } from 'react'
import axios from 'axios'

type AlertType = 'request' | 'deadline' | 'announcement'
type AlertStatus = 'open' |  'in_progress' | 'done' | 'archived' 
type Audience = 'all' | 'faculty' | 'students' | 'admins'

type AdminAlert = {
  alertID: number
  title: string
  description: string
  alertType: AlertType
  audience: Audience
  dueAt: string | null
  status: AlertStatus
  createdAt: string
}

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${window.location.protocol}//${window.location.hostname}:3000`

function AdminAlerts() {
  const [alerts, setAlerts] = useState<AdminAlert[]>([])
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [alertType, setAlertType] = useState<AlertType>('request')
  const [audience, setAudience] = useState<Audience>('all')
  const [dueAt, setDueAt] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const apiUrl = `${apiBaseUrl.replace(/\/$/, '')}/api/admin/alerts`

  useEffect(() => {
    const controller = new AbortController()

    async function loadAlerts() {
      try{
        const response = await axios.get<{ alerts: AdminAlert[] }>(apiUrl, {
          signal: controller.signal,
          withCredentials: true,
        })
        setAlerts(response.data.alerts)
      } catch {
        if(!controller.signal.aborted) setError('Unable to load alerts.')
      }finally {
       if (!controller.signal.aborted) setLoading(false)
      }
    }

    void loadAlerts()
    return () => controller.abort()
  }, [apiUrl])

  async function createAlert(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')

    try {
      const response = await axios.post<{ alert: AdminAlert }>(apiUrl, {
        title: title.trim(),
        description: description.trim(),
        alertType,
        audience,
        dueAt: dueAt ? new Date(dueAt).toISOString() : null,
      }, { withCredentials: true})

      setAlerts((current) => [response.data.alert, ...current])
      setTitle('')
      setDescription('')
      setDueAt('')
    } catch {
      setError('Unable to create alert. Check the details and try again.')
    }
  }

  async function changeStatus(alertID: number, status: AlertStatus) {
    setError('')

    try {
      const response = await axios.patch<{ alert: AdminAlert }>(
        `${apiUrl}/${alertID}`,
        {status},
        {withCredentials: true},
      )
      setAlerts((current) => current.map((alert) =>
      alert.alertID === alertID ? response.data.alert : alert, 
    ))
    } catch {
      setError('Unable to update alert.')
    }
  }

  return (
    <section id="admin-alerts" className="dashboard-card" aria-labelledby="admin-alerts-heading">
      <h2 id="admin-alerts-heading">Alerts</h2>

      <form onSubmit={createAlert}>
        <label htmlFor="alert-title">Title</label>
        <input
          id="alert-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          required
        />

        <label htmlFor="alert-description">Details</label>
        <textarea
          id="alert-description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />

        <label htmlFor='alert-type'>Type</label>
        <select
          id="alert-type"
          value={alertType}
          onChange={(event) => setAlertType(event.target.value as AlertType)}
        >
          <option value="request">Request</option>
          <option value="deadline">Deadline</option>
          <option value="announcement">Announcement</option>
        </select>

        <label htmlFor="alert-audience">Audience</label>
        <select
          id="alert-audience"
          value={audience}
          onChange={(event) => setAudience(event.target.value as Audience)}
        >
          <option value="all">Everyone</option>
          <option value="faculty">Faculty</option>
          <option value="students">Students</option>
          <option value="admins">Admins</option>
        </select>

        <label htmlFor='alert-due-at'>Due Date</label>
        <input  
          id="alert-due-at"
          type="datetime-local"
          value={dueAt}
          onChange={(event) => setDueAt(event.target.value)}
        />

        <button type="submit">Create alert</button>
      </form>

      {error && <p role="alert">{error}</p>}
      {loading && <p>Loading alerts...</p>}

      {!loading && alerts.length === 0 && <p>No alerts yet.</p>}

      <ul>
        {alerts.map((alert) => (
          <li key={alert.alertID}>
            <h3>{alert.title}</h3>
            <p>{alert.description}</p>
            <p>
              {alert.alertType} * {alert.audience} * {alert.status}
              {alert.dueAt && ` * Due${new Date(alert.dueAt).toLocaleString()}`} 
            </p>
            {alert.status === 'open' && (
              <button type='button' onClick={() => changeStatus(alert.alertID, 'in_progress')}>
                Start
              </button>
            )}
            {alert.status !== 'done' &&  alert.status !== 'archived' && (
              <button type='button' onClick={() => changeStatus(alert.alertID, 'done')}>
                Mark done
              </button>
            )}
            {alert.status !== 'archived' && (
              <button type='button' onClick={() => changeStatus(alert.alertID, 'archived')}>
                Archive
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

export default AdminAlerts