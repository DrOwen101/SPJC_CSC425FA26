import { useEffect, useState } from 'react'
import axios from 'axios'
import './CampusOverview.css'

type OverviewStats = {
  activeStudents: number
  courses: number
}

function CampusOverview() {
  const [stats, setStats] = useState<OverviewStats | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadStats() {
      try {
        const response = await axios.get<OverviewStats>(
          'http://localhost:3000/api/database/overview',
          { signal: controller.signal }
        )
        setStats(response.data)
      } catch (requestError) {
        if (axios.isCancel(requestError)) {
          return
        }
        setError('Unable to load campus overview.')
      }
    }

    void loadStats()
    return () => controller.abort()
  }, [])

  return (
    <section
      id="campus-overview"
      className="dashboard-card campus-overview"
      aria-labelledby="campus-overview-heading"
      tabIndex={-1}
    >
      <h2 id="campus-overview-heading">Campus Overview</h2>
      {error && <p role="alert">{error}</p>}
      {!stats && !error && <p role="status">Loading campus overview...</p>}
      {stats && !error && (
        <>
          <dl className="campus-overview-stats">
            <div>
              <dt>Active students</dt>
              <dd>{stats.activeStudents}</dd>
            </div>
            <div>
              <dt>Courses in transcripts</dt>
              <dd>{stats.courses}</dd>
            </div>
          </dl>
          <p className="campus-overview-note">
            Course count reflects distinct course codes in the transcript demo data.
          </p>
        </>
      )}
    </section>
  )
}

export default CampusOverview
