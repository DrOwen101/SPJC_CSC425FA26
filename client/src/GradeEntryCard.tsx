import { useEffect, useState, type FormEvent, type JSX } from 'react'
import axios from 'axios'

interface SubmittedGrade {
  gradeId: number
  studentId: string
  classId: string
  letterGrade: string
  feedback: string
}

const apiBaseUrl =
  import.meta.env.VITE_API_BASE_URL ||
  `${window.location.protocol}//${window.location.hostname}:3000`

function GradeEntryCard({
  id = 'grade-entry-card',
  mode = 'faculty',
  adminKey = '',
}: { id?: string; mode?: 'faculty' | 'admin'; adminKey?: string }): JSX.Element {
  const [grades, setGrades] = useState<SubmittedGrade[]>([])
  const [studentId, setStudentId] = useState('')
  const [classId, setClassId] = useState('')
  const [letterGrade, setLetterGrade] = useState('A')
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')
  const isAdmin = mode === 'admin'

  useEffect(() => {
    axios
      .get<SubmittedGrade[]>(
        `${apiBaseUrl.replace(/\/$/, '')}${isAdmin ? '/api/admin/grades' : '/api/faculty/grades'}`,
        { headers: isAdmin ? { 'x-admin-key': adminKey } : { 'x-user-role': 'faculty' } }
      )
      .then((res) => setGrades(res.data))
      .catch(() => setError('Unable to load submitted grades.'))
  }, [isAdmin, adminKey])

  if (isAdmin) {
    const needsReview = grades.filter((grade) => ['D', 'F'].includes(grade.letterGrade))
    return (
      <section id={id} className="dashboard-card" aria-labelledby="grade-audit-heading" tabIndex={-1}>
        <h2 id="grade-audit-heading">Faculty Grade Audit</h2>
        <p>Review submitted faculty grades and identify D/F outcomes for follow-up.</p>
        {error && <p className="field-error" role="alert">{error}</p>}
        {!error && grades.length === 0 ? <p role="status">No submitted grades found.</p> : (
          <div className="enrollment-table-area">
            <p><strong>{needsReview.length}</strong> grade record(s) require academic review.</p>
            <table className="enrollment-table">
              <thead>
                <tr><th>Student</th><th>Class</th><th>Grade</th><th>Review status</th></tr>
              </thead>
              <tbody>
                {grades.map((grade) => (
                  <tr key={grade.gradeId}>
                    <td>{grade.studentId}</td>
                    <td>{grade.classId}</td>
                    <td>{grade.letterGrade}</td>
                    <td>{['D', 'F'].includes(grade.letterGrade) ? 'Follow-up recommended' : 'No flag'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    )
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!studentId.trim() || !classId.trim()) {
      setError('Student ID and Class ID are required.')
      return
    }
    setError('')

    try {
      const res = await axios.post<SubmittedGrade>(
        `${apiBaseUrl.replace(/\/$/, '')}/api/faculty/grades`,
        { studentId, classId, letterGrade, feedback },
        { headers: { 'x-user-role': 'faculty' } }
      )
      setGrades([res.data, ...grades])
      setStudentId('')
      setClassId('')
      setFeedback('')
    } catch {
      setError('Failed to submit grade.')
    }
  }

  return (
    <section id={id} className="dashboard-card" aria-labelledby="grade-entry-heading">
      <h2 id="grade-entry-heading">Grade Entry &amp; Feedback</h2>
      <p>Submit official course grades and instructor feedback to PostgreSQL.</p>

      <form className="gpa-form" onSubmit={handleSubmit} noValidate>
        <label htmlFor="grade-student-id">Student ID &amp; Class ID</label>
        <div className="gpa-entry-row">
          <input
            id="grade-student-id"
            type="text"
            placeholder="Student ID (1001)"
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
          />
          <input
            type="text"
            placeholder="Class ID (CSC425)"
            value={classId}
            onChange={(e) => setClassId(e.target.value)}
          />
          <select value={letterGrade} onChange={(e) => setLetterGrade(e.target.value)}>
            {['A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'D', 'F'].map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
        </div>

        <label htmlFor="grade-feedback">Feedback (optional)</label>
        <div className="gpa-entry-row">
          <input
            id="grade-feedback"
            type="text"
            placeholder="e.g., Strong final project implementation"
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
          />
          <button type="submit">Submit Grade</button>
        </div>

        {error && <p className="field-error" role="alert">{error}</p>}
      </form>

      <div className="grade-list-area">
        <h3>Recent Submissions</h3>
        {grades.length === 0 ? (
          <p>No grades submitted yet.</p>
        ) : (
          <ol className="grade-list">
            {grades.map((g) => (
              <li key={g.gradeId}>
                <span>
                  <strong>{g.studentId}</strong> ({g.classId}) {g.feedback ? `— ${g.feedback}` : ''}
                </span>
                <span><strong>{g.letterGrade}</strong></span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  )
}

export default GradeEntryCard