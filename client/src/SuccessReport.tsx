import { useEffect, useId, useState } from 'react'
import { adminError, getSuccessReport, type SuccessRow } from './adminApi'

// The faculty grade table edits one section and shows its class GPA. This compares class GPA
// and D/F counts across all sections, read-only, so an administrator can spot struggling courses.
export default function SuccessReport({ refreshKey }: { refreshKey: number }) {
    const labelId = useId()
    const [rows, setRows] = useState<SuccessRow[]>([])
    const [busy, setBusy] = useState(true)
    const [error, setError] = useState('')

    useEffect(() => {
        setError('')
        let active = true
        getSuccessReport()
            .then((data) => { if (active) setRows(data) })
            .catch((requestError) => { if (active) setError(adminError(requestError)) })
            .finally(() => { if (active) setBusy(false) })
        return () => { active = false }
    }, [refreshKey])

    const enrolled = rows.reduce((sum, row) => sum + row.enrolled, 0)
    const graded = rows.reduce((sum, row) => sum + row.graded, 0)

    return (
        <section id="reports" className="dashboard-card faculty-card" aria-labelledby={`${labelId}-heading`} tabIndex={-1}>
            <h2 id={`${labelId}-heading`}>Student success report</h2>
            <p role="status">{busy ? 'Loading report…' : `${rows.length} sections, ${enrolled} enrollments, ${graded} grades posted.`}</p>
            {error && <p role="alert" className="field-error">{error}</p>}
            {rows.length > 0 && (
                <div className="faculty-table-scroll">
                    <table>
                        <caption>Class GPA is on a 4.0 scale from posted final grades</caption>
                        <thead>
                            <tr>
                                <th scope="col">Course</th><th scope="col">Term</th><th scope="col">Instructor</th>
                                <th scope="col">Enrolled</th><th scope="col">Graded</th>
                                <th scope="col">Class GPA</th><th scope="col">D or F</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((row) => (
                                <tr key={row.sectionId}>
                                    <th scope="row">{row.courseCode}-{row.sectionNumber}</th>
                                    <td>{row.term}</td>
                                    <td>{row.instructorName}</td>
                                    <td>{row.enrolled}</td>
                                    <td>{row.graded}</td>
                                    <td>{row.classGpa === null ? '--' : row.classGpa.toFixed(2)}</td>
                                    <td>{row.lowGrades}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    )
}