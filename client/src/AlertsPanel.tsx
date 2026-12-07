import axios from 'axios'
import { useEffect, useState } from 'react'
import { dashboardApi } from './dashboardApi'

type Alert = {
  alertId: number
  message: string
  createdAt: string
}

function isAlertsResponse(value: unknown): value is { alerts: Alert[] } {
  if (!value || typeof value !== 'object' || !('alerts' in value) || !Array.isArray(value.alerts)) {
    return false
  }
  return value.alerts.every((alert) =>
    alert !== null
    && typeof alert === 'object'
    && 'alertId' in alert
    && typeof alert.alertId === 'number'
    && 'message' in alert
    && typeof alert.message === 'string'
    && 'createdAt' in alert
    && typeof alert.createdAt === 'string',
  )
}

type AlertsPanelProps = {
  refreshKey?: number
  canManage?: boolean
}

function AlertsPanel({ refreshKey = 0, canManage = false }: AlertsPanelProps) {
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [removingId, setRemovingId] = useState<number | null>(null)

  useEffect(() => {
    let isMounted = true

    async function loadAlerts() {
      try {
        const response = await dashboardApi.get<unknown>('/api/alerts')
        if (!isAlertsResponse(response.data)) {
          throw new Error('The alerts service returned unexpected data.')
        }
        if (isMounted) {
          setAlerts(response.data.alerts)
          setErrorMessage('')
        }
      } catch (error) {
        if (isMounted) {
          setErrorMessage(error instanceof Error ? error.message : 'Unable to load campus alerts.')
        }
      } finally {
        if (isMounted) setIsLoading(false)
      }
    }

    void loadAlerts()
    const timer = window.setInterval(() => void loadAlerts(), 30000)
    return () => {
      isMounted = false
      window.clearInterval(timer)
    }
  }, [refreshKey])

  async function removeAlert(alertId: number) {
    setRemovingId(alertId)
    setErrorMessage('')
    try {
      await dashboardApi.delete(`/api/admin/alerts/${alertId}`)
      setAlerts((currentAlerts) => currentAlerts.filter((alert) => alert.alertId !== alertId))
    } catch (error) {
      setErrorMessage(
        axios.isAxiosError(error)
          ? 'Unable to remove this alert. Please try again.'
          : error instanceof Error ? error.message : 'Unable to remove this alert.',
      )
    } finally {
      setRemovingId(null)
    }
  }

  if (isLoading) return <p role="status">Loading campus alerts…</p>
  if (errorMessage && alerts.length === 0) return <p className="field-error" role="alert">{errorMessage}</p>
  if (alerts.length === 0) {
    return (
      <>
        {errorMessage && <p className="field-error" role="alert">{errorMessage}</p>}
        <p>No campus alerts right now.</p>
      </>
    )
  }

  return (
    <>
      {errorMessage && <p className="field-error" role="alert">{errorMessage}</p>}
      <ul className="alert-list" aria-live="polite">
        {alerts.map((alert) => (
          <li key={alert.alertId}>
            <div>
              <p>{alert.message}</p>
              <time dateTime={alert.createdAt}>{new Date(alert.createdAt).toLocaleString()}</time>
            </div>
            {canManage && (
              <button
                type="button"
                onClick={() => void removeAlert(alert.alertId)}
                disabled={removingId === alert.alertId}
              >
                {removingId === alert.alertId ? 'Removing…' : 'Remove'}
              </button>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}

export default AlertsPanel
