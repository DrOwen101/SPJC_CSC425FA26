import { useEffect, useState } from 'react'
import axios from 'axios'
import { dashboardApi } from './dashboardApi'

type SectionPerformance = {
  sectionId: string
  courseCode: string
  term: string
  sectionName: string
  gradedRecords: number
  averageGradePoints: number | null
  gradeCounts: Record<string, number>
}

const gradeOrder = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'D-', 'F']

function AdminPerformanceReport() {
  const [sections, setSections] = useState<SectionPerformance[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let isMounted = true

    async function loadReport() {
      try {
        const response = await dashboardApi.get<{ sections: SectionPerformance[] }>(
          '/api/admin/reports/performance',
        )
        if (isMounted) setSections(response.data.sections)
      } catch (error) {
        if (isMounted) {
          setErrorMessage(
            axios.isAxiosError<{ error?: string }>(error)
              ? error.response?.data?.error || 'Unable to load the campus performance report.'
              : 'Unable to load the campus performance report.',
          )
        }
      } finally {
        if (isMounted) setIsLoading(false)
      }
    }

    void loadReport()
    return () => {
      isMounted = false
    }
  }, [])

  return (
    <section id="reports" className="dashboard-card" aria-labelledby="reports-heading" tabIndex={-1}>
      <h2 id="reports-heading">Campus Course Performance</h2>
      <p>Compare unweighted grade averages and grade distributions across campus sections.</p>
      {isLoading && <p role="status">Loading campus performance…</p>}
      {errorMessage && <p className="field-error" role="alert">{errorMessage}</p>}
      {!isLoading && sections.length === 0 && !errorMessage && (
        <p>No graded course records are available yet.</p>
      )}
      {sections.length > 0 && (
        <div className="admin-table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Course section</th>
                <th scope="col">Graded records</th>
                <th scope="col">Average points</th>
                <th scope="col">Grade distribution</th>
              </tr>
            </thead>
            <tbody>
              {sections.map((section) => (
                <tr key={section.sectionId}>
                  <th scope="row">
                    {section.courseCode} · {section.term} · {section.sectionName}
                  </th>
                  <td>{section.gradedRecords}</td>
                  <td>
                    {section.averageGradePoints === null
                      ? 'No grades'
                      : `${section.averageGradePoints.toFixed(2)} / 4.00`}
                  </td>
                  <td>
                    {gradeOrder
                      .filter((grade) => section.gradeCounts[grade] > 0)
                      .map((grade) => `${grade}: ${section.gradeCounts[grade]}`)
                      .join(' · ') || 'No grades'}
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

export default AdminPerformanceReport
