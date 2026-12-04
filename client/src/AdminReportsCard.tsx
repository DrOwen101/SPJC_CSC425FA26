import { useEffect, useState, type JSX } from 'react'
import axios from 'axios'

interface EnrollmentReport {
  total: number
  byStatus: Array<{ status: string; count: number }>
}

const apiBaseUrl =
  import.meta.env.VITE_API_BASE_URL ||
  `${window.location.protocol}//${window.location.hostname}:3000`

function AdminReportsCard({ adminKey }: { adminKey: string }): JSX.Element {
  const [report, setReport] = useState<EnrollmentReport | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    axios.get<EnrollmentReport>(
      `${apiBaseUrl.replace(/\/$/, '')}/api/admin/reports/enrollments`,
      { headers: { 'x-admin-key': adminKey }, signal: controller.signal }
    ).then((response) => setReport(response.data)).catch((requestError: unknown) => {
      if (!controller.signal.aborted) {
        setError(
          axios.isAxiosError(requestError) && requestError.response?.status === 403
            ? 'Administrator access was rejected. Check the configured key.'
            : 'Unable to load enrollment report.'
        )
      }
    })
    return () => controller.abort()
  }, [adminKey])

  return (
    <section id="reports" className="dashboard-card" aria-labelledby="reports-heading" tabIndex={-1}>
      <h2 id="reports-heading">Enrollment Report</h2>
      <p>Live totals from the enrollment database, grouped by registration status.</p>
      {error && <p className="field-error" role="alert">{error}</p>}
      {!error && !report ? <p role="status">Loading enrollment report…</p> : report && (
        <>
          <p className="metric">{report.total}</p>
          <p>Total enrollment records</p>
          {report.byStatus.length === 0 ? <p>No enrollment records found.</p> : (
            <ul className="detail-list">
              {report.byStatus.map((row) => (
                <li key={row.status}><strong>{row.count}</strong> {row.status}</li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}

export default AdminReportsCard
