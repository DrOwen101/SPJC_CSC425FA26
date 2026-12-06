import { useState, type FormEvent } from 'react'
import axios, { type AxiosInstance } from 'axios'
import { normalizeName, type Student } from './studentLookupApi'

type DirectoryStudent = Student & { courseCount: number }

type Props = {
  api: AxiosInstance
  auth: { username: string; password: string }
}

export default function AdminStudentDirectory({ api, auth }: Props) {
  const [search, setSearch] = useState('')
  const [students, setStudents] = useState<DirectoryStudent[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function searchDirectory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setStudents(null)

    try {
      const { data } = await api.get<{ students: DirectoryStudent[] }>(
        '/api/admin/student-directory',
        { auth, params: { q: normalizeName(search) } },
      )
      setStudents(data.students)
    } catch (requestError) {
      const detail = axios.isAxiosError<{ error?: string }>(requestError)
        ? requestError.response?.data?.error
        : undefined
      setError(detail || 'Unable to load the student directory.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section
      id="user-management"
      className="dashboard-card"
      aria-labelledby="directory-heading"
      tabIndex={-1}
    >
      <h2 id="directory-heading">Student Directory</h2>
      <p id="directory-help">Search by name, student ID, or major. Leave blank to list all students.</p>

      <form onSubmit={searchDirectory}>
        <label htmlFor="directory-search">Student search</label>{' '}
        <input
          id="directory-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-describedby="directory-help"
          maxLength={100}
          disabled={busy}
        />{' '}
        <button type="submit" disabled={busy}>
          {busy ? 'Searching…' : 'Search directory'}
        </button>
      </form>

      {error && <p role="alert">{error}</p>}
      {students && (
        <p role="status">
          {students.length === 0 ? 'No matching students.' : `Students found: ${students.length}`}
        </p>
      )}
      {students && students.length > 0 && (
        <ul className="detail-list">
          {students.map((student) => (
            <li key={student.studentID}>
              <strong>{student.firstName} {student.lastName}</strong><br />
              Student ID {student.studentID} · {student.major}<br />
              Enrolled courses: {student.courseCount}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}