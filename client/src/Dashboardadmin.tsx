import { useEffect, useState, type FormEvent } from 'react'
import axios from 'axios'
import FacultyRoster from './FacultyRoster'
import { FacultySummary } from './FacultyFeatures'
import {
  AdminEnrollmentTrends,
  AdminAttendanceConcerns,
} from './AdminFeatures'

const API = 'http://localhost:3000/api'

type AdminUser = {
  id: number
  email: string
  role: string
}

type AdminSection = {
  id: number
  course_code: string
  course_name: string
  semester: string
  section_code: string
  instructor: string
}

function Dashboardadmin() {
  const [user, setUser] = useState<AdminUser | null>(null)
  const [checking, setChecking] = useState(true)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [loggingIn, setLoggingIn] = useState(false)

  const [sections, setSections] = useState<AdminSection[]>([])
  const [selectedTerm, setSelectedTerm] = useState('')
  const [sectionId, setSectionId] = useState<number | null>(null)
  const [sectionsError, setSectionsError] = useState('')
  const [sectionsLoading, setSectionsLoading] = useState(false)

  useEffect(() => {
    let active = true

    axios.get<{ user: AdminUser }>(
      `${API}/auth/me`,
      { withCredentials: true }
    )
      .then(({ data }) => {
        if (!active) return

        if (data.user.role === 'administrator') {
          setUser(data.user)
        } else {
          setLoginError(
            'Administrator access is required for this dashboard.'
          )
        }
      })
      .catch((error) => {
        if (!active) return

        if (error.response?.status !== 401) {
          setLoginError('Unable to verify the current session.')
        }
      })
      .finally(() => {
        if (active) setChecking(false)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!user) return

    const controller = new AbortController()

    setSectionsLoading(true)
    setSectionsError('')

    axios.get<{ sections: AdminSection[] }>(
      `${API}/admin/sections`,
      {
        withCredentials: true,
        signal: controller.signal,
      }
    )
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          const initialSection =
            data.sections.find((section) => section.semester === 'Fall 2026')
            ?? data.sections[0]

          setSections(data.sections)
          setSelectedTerm(initialSection?.semester ?? '')
          setSectionId(initialSection?.id ?? null)
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setSectionsError('Unable to load available sections.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setSectionsLoading(false)
        }
      })

    return () => controller.abort()
  }, [user])

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    setLoginError('')
    setLoggingIn(true)

    try {
      const { data } = await axios.post<{ user: AdminUser }>(
        `${API}/auth/login`,
        { email, password },
        { withCredentials: true }
      )

      if (data.user.role === 'administrator') {
        setUser(data.user)
      } else {
        setLoginError(
          'This account is not an administrator account.'
        )
      }
    } catch {
      setLoginError(
        'Unable to log in. Check your email and password.'
      )
    } finally {
      setPassword('')
      setLoggingIn(false)
    }
  }

  async function logout() {
    try {
      await axios.post(
        `${API}/auth/logout`,
        {},
        { withCredentials: true }
      )

      setUser(null)
      setSections([])
      setSectionId(null)
      setSectionsError('')
      setLoginError('')
      setEmail('')
    } catch {
      setSectionsError('Unable to log out. Please try again.')
    }
  }

  const academicTerms = [...new Set(
    sections.map((section) => section.semester)
  )].sort((a, b) => {
    const [seasonA, yearA] = a.split(' ')
    const [seasonB, yearB] = b.split(' ')

    const seasonOrder: Record<string, number> = {
      Winter: 0,
      Spring: 1,
      Summer: 2,
      Fall: 3,
    }

    return Number(yearA) - Number(yearB)
      || (seasonOrder[seasonA] ?? 0)
      - (seasonOrder[seasonB] ?? 0)
  })

  const filteredSections = sections.filter(
    (section) => section.semester === selectedTerm
  )

  const selectedSection = sections.find(
    (section) => section.id === sectionId
  )

  function handleTermChange(term: string) {
    setSelectedTerm(term)

    const firstSection = sections.find(
      (section) => section.semester === term
    )

    setSectionId(firstSection?.id ?? null)
  }

  function handleSectionChange(id: number) {
    const section = sections.find(
      (section) => section.id === id
    )

    if (section) {
      setSelectedTerm(section.semester)
      setSectionId(section.id)
    }
  }

  if (checking) {
    return (
      <main
        id="admin-dashboard"
        className="dashboard"
        tabIndex={-1}
      >
        <p role="status">Checking administrator session...</p>
      </main>
    )
  }

  if (!user) {
    return (
      <main
        id="admin-dashboard"
        className="dashboard"
        aria-labelledby="admin-title"
        tabIndex={-1}
      >
        <header className="dashboard-header">
          <h1 id="admin-title">Administrator Login</h1>

          <p>
            Sign in with an authorized administrator account
            to access campus reports and academic records.
          </p>
          <p>
            Current demo user: <br />
            <strong>Email:</strong> admin@example.edu <br />
            <strong>Password:</strong> adminpass <br />
          </p>
        </header>

        <section
          className="dashboard-card"
          aria-labelledby="admin-login-heading"
        >
          <h2 id="admin-login-heading">Sign in</h2>

          <form onSubmit={login}>
            <label htmlFor="admin-email">Email</label>{' '}

            <input
              id="admin-email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) =>
                setEmail(event.target.value)
              }
            />{' '}

            <label htmlFor="admin-password">Password</label>{' '}

            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) =>
                setPassword(event.target.value)
              }
            />{' '}

            <button type="submit" disabled={loggingIn}>
              {loggingIn ? 'Logging in...' : 'Log in'}
            </button>
          </form>

          {loginError && (
            <p className="field-error" role="alert">
              {loginError}
            </p>
          )}
        </section>
      </main>
    )
  }

  return (
    <main
      id="admin-dashboard"
      className="dashboard"
      aria-labelledby="admin-title"
      tabIndex={-1}
    >
      <header className="dashboard-header">
        <p className="eyebrow">
          Your administration workspace
        </p>

        <h1 id="admin-title">Admin Dashboard</h1>

        <p>
          Review campus enrollment, attendance concerns,
          student rosters, and academic performance.
        </p>

        <p>Signed in as {user.email}</p>

        <button type="button" onClick={logout}>
          Log out
        </button>
      </header>

      <nav className="dashboard-nav" aria-label="Admin sections">
        <ul>
          <li>
            <a href="#admin-sections">Course Sections</a>
          </li>

          <li>
            <a href="#admin-enrollment-trends">
              Enrollment Trends
            </a>
          </li>

          <li>
            <a href="#admin-attendance-concerns">
              Attendance Concerns
            </a>
          </li>

          <li>
            <a href="#admin-roster">Class Roster</a>
          </li>

          <li>
            <a href="#admin-grade-summary">Grade Summary</a>
          </li>
        </ul>
      </nav>

      <div className="dashboard-grid">
        <section
          id="admin-sections"
          className="dashboard-card admin-section-selector"
          aria-labelledby="admin-sections-heading"
          tabIndex={-1}
        >
          <h2 id="admin-sections-heading">Course Sections</h2>

          <p>
            Select an academic term and course section to review
            its academic records.
          </p>

          <div>
            <label htmlFor="admin-term">Academic term</label>{' '}

            <select
              id="admin-term"
              value={selectedTerm}
              disabled={sectionsLoading || academicTerms.length === 0}
              onChange={(event) =>
                handleTermChange(event.target.value)
              }
            >
              {academicTerms.length === 0 && (
                <option value="">
                  {sectionsLoading
                    ? 'Loading terms...'
                    : 'No terms available'}
                </option>
              )}

              {academicTerms.map((term) => (
                <option key={term} value={term}>
                  {term}
                </option>
              ))}
            </select>
          </div>

          <div style={{ marginTop: '12px' }}>
            <label htmlFor="admin-section">Course / section</label>{' '}

            <select
              id="admin-section"
              value={sectionId ?? ''}
              disabled={
                sectionsLoading || filteredSections.length === 0
              }
              onChange={(event) =>
                handleSectionChange(Number(event.target.value))
              }
            >
              {filteredSections.length === 0 && (
                <option value="">No sections available</option>
              )}

              {filteredSections.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.course_code}
                  {' — '}
                  {section.course_name}
                  {', Section '}
                  {section.section_code}
                </option>
              ))}
            </select>
          </div>

          {selectedSection && (
            <>
              <p>
                <strong>Instructor:</strong>{' '}
                {selectedSection.instructor}
              </p>

              <p>
                <strong>Academic term:</strong>{' '}
                {selectedSection.semester}
              </p>
            </>
          )}

          {sectionsError && (
            <p className="field-error" role="alert">
              {sectionsError}
            </p>
          )}
        </section>

        <AdminEnrollmentTrends />

        <AdminAttendanceConcerns
          onSelectSection={handleSectionChange}
        />

        <FacultyRoster
          key={`admin-roster-${sectionId}`}
          sectionId={sectionId}
          mode="admin"
        />

        <FacultySummary
          key={`admin-summary-${sectionId}`}
          sectionId={sectionId}
          refreshKey={0}
          mode="admin"
        />
      </div>
    </main>
  )
}

export default Dashboardadmin
