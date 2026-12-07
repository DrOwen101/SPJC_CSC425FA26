import { useEffect, useState } from 'react'
import axios from 'axios'
import { getHistory, HISTORY_UPDATED_EVENT, type HistoryEntry } from './historyApi'
import './AdminAlertsCard.css'

function AdminAlertsCard() {
  const [entries, setEntries] = useState<HistoryEntry[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    function handleHistoryUpdate() {
      setRefreshKey((current) => current + 1)
    }

    window.addEventListener(HISTORY_UPDATED_EVENT, handleHistoryUpdate)
    return () => window.removeEventListener(HISTORY_UPDATED_EVENT, handleHistoryUpdate)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    setIsLoading(true)
    setError('')

    async function loadHistory() {
      try {
        const history = await getHistory(controller.signal)
        if (controller.signal.aborted) return
        setEntries(history)
      } catch (requestError) {
        if (controller.signal.aborted) return
        let message = 'Unable to load history. Please try again.'
        if (axios.isAxiosError(requestError)) {
          const status = requestError.response?.status
          if (requestError.code === 'ECONNABORTED') {
            message = 'The history request timed out. Please try again.'
          } else if (status) {
            message = `The history request failed (HTTP ${status}). Please try again.`
          } else {
            message = 'Unable to reach the history service. Check your connection and try again.'
          }
        } else if (requestError instanceof Error) {
          message = requestError.message
        }
        setError(message)
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    void loadHistory()
    return () => controller.abort()
  }, [refreshKey])

  const newestFirst = [...entries].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))

  return (
    <section id="admin-alerts" className="dashboard-card" aria-labelledby="admin-alerts-heading" tabIndex={-1}>
      <h2 id="admin-alerts-heading">Alerts</h2>
      {isLoading && <p role="status">Loading history…</p>}
      {error && <p role="alert">{error}</p>}
      {!isLoading && !error && entries.length === 0 && <p>No history entries yet.</p>}
      {newestFirst.length > 0 && (
        <div className="admin-alerts-history-scroll" role="region" aria-label="History entries" tabIndex={0}>
          <table className="admin-alerts-history-table" aria-label="History entries">
            <colgroup>
              <col className="admin-alerts-history-timestamp-column" />
              <col />
            </colgroup>
            <tbody>
              {newestFirst.map((entry, index) => (
                <tr key={`${entry.timestamp}-${index}`}>
                  <td>
                    <span className="admin-alerts-history-visually-hidden">Date and time: </span>
                    <time dateTime={entry.timestamp}>{new Date(entry.timestamp).toLocaleString()}</time>
                  </td>
                  <td>
                    <span className="admin-alerts-history-visually-hidden">Message: </span>
                    {entry.message}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export default AdminAlertsCard
