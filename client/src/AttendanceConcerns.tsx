import { useEffect, useId, useState } from 'react'
import { adminError, getAbsenceConcerns, type AbsenceConcern } from './adminApi'

export default function AttendanceConcerns({ refreshKey }: { refreshKey: number }) {
    const labelId = useId()
    const [concerns, setConcerns] = useState<AbsenceConcern[]>([])
    const [busy, setBusy] = useState(true)
    const [error, setError] = useState('')

    useEffect(() => {
        setError('')
        let active = true
        getAbsenceConcerns()
            .then((rows) => { if (active) setConcerns(rows) })
            .catch((requestError) => { if (active) setError(adminError(requestError)) })
            .finally(() => { if (active) setBusy(false) })
        return () => { active = false }
    }, [refreshKey])

    return (
        <section id="admin-alerts" className="dashboard-card faculty-card" aria-labelledby={`${labelId}-heading`} tabIndex={-1}>
            <h2 id={`${labelId}-heading`}>Attendance concerns</h2>
            <p>Students with 3 or more absences in a section, across every section and instructor.</p>
            <p role="status">{busy ? 'Loading attendance concerns…' : ''}</p>
            {error && <p role="alert" className="field-error">{error}</p>}
            {!busy && !error && concerns.length === 0 && <p>No students have reached 3 absences.</p>}
            {concerns.length > 0 && (
                <div className="faculty-table-scroll">
                    <table>
                        <caption>{concerns.length} students flagged</caption>
                        <thead>
                            <tr>
                                <th scope="col">Student</th><th scope="col">Course</th><th scope="col">Term</th>
                                <th scope="col">Instructor</th><th scope="col">Absences</th>
                            </tr>
                        </thead>
                        <tbody>
                            {concerns.map((row) => (
                                <tr key={`${row.studentId}-${row.courseCode}-${row.sectionNumber}-${row.term}`}>
                                    <td>{row.firstName} {row.lastName}</td>
                                    <td>{row.courseCode}-{row.sectionNumber}</td>
                                    <td>{row.term}</td>
                                    <td>{row.instructorName}</td>
                                    <td>{row.absences}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    )
}