import { useCallback, useEffect, useRef, useState } from 'react'
import axios from 'axios'
import './DatabaseStatus.css'

type DatabaseStatusResponse = {
  status: string
  database: string
}

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL
  || `${window.location.protocol}//${window.location.hostname}:3000`

function isHealthyResponse(value: unknown): value is DatabaseStatusResponse {
  return typeof value === 'object'
    && value !== null
    && 'status' in value
    && value.status === 'ok'
    && 'database' in value
    && value.database === 'connected'
}

function DatabaseStatus() {
  const [status, setStatus] = useState<'checking' | 'healthy' | 'unavailable'>('checking')
  const [isChecking, setIsChecking] = useState(true)
  const activeRequest = useRef<AbortController | null>(null)

  const checkHealth = useCallback(async () => {
    activeRequest.current?.abort()
    const controller = new AbortController()
    activeRequest.current = controller
    setStatus('checking')
    setIsChecking(true)

    try {
      const response = await axios.get<unknown>(
        `${apiBaseUrl.replace(/\/$/, '')}/api/health`,
        { signal: controller.signal, timeout: 10000 },
      )
      if (!controller.signal.aborted) {
        setStatus(isHealthyResponse(response.data) ? 'healthy' : 'unavailable')
      }
    } catch {
      if (!controller.signal.aborted) setStatus('unavailable')
    } finally {
      if (!controller.signal.aborted) setIsChecking(false)
    }
  }, [])

  useEffect(() => {
    void checkHealth()
    return () => activeRequest.current?.abort()
  }, [checkHealth])

  const message = {
    checking: 'Checking student_records database...',
    healthy: 'student_records database is working properly.',
    unavailable: 'Connection issue: student_records database is unavailable.',
  }[status]

  return (
    <section
      id="database-status"
      className="dashboard-card database-status"
      aria-labelledby="database-status-heading"
      tabIndex={-1}
    >
      <h2 id="database-status-heading">Database Status</h2>
      <p className={`database-status-message is-${status}`} role={status === 'unavailable' ? 'alert' : 'status'}>
        {message}
      </p>
      <button
        className="database-status-button"
        type="button"
        onClick={() => void checkHealth()}
        disabled={isChecking}
      >
        {isChecking ? 'Checking...' : 'Check database'}
      </button>
    </section>
  )
}

export default DatabaseStatus
