import { useEffect, useState } from 'react'
import axios from 'axios'
import SPJCLogo from './assets/SPJCLogo.jpg'
import Dashboardadmin from './Dashboardadmin'
import Dashboardfaculty from './Dashboardfaculty'
import Dashboardstudent from './Dashboardstudent'
import Login from './Login'
import { authError, getCurrentUser, login, logout, type AppRole, type AuthUser } from './authAPI'
import './App.css'

// A union type restricts role values to these three strings.
type DashboardRole = 'student' | 'faculty' | 'admin'

// Match both page links and section links, so refresh and Back/Forward work.
// These IDs must match the id attributes in the three dashboard components.
function getRole(hash: string): DashboardRole | null {
  const id = hash.slice(1)
  if (['student-dashboard', 'student-lookup', 'gpa', 'attendance', 'transcript', 'alerts', 'courses'].includes(id)) return 'student'
  if (['faculty-dashboard', 'faculty-courses', 'class-rosters', 'grading', 'faculty-alerts', 'teaching-schedule'].includes(id)) return 'faculty'
  if (['admin-dashboard', 'user-management', 'course-management', 'reports', 'admin-alerts', 'system-status'].includes(id)) return 'admin'
  return null
}

// Explicit switch cases keep the role-to-component relationship easy to follow.
function getDashboard(activeDashboard: DashboardRole | null) {
  switch (activeDashboard) {
    case 'student': return <Dashboardstudent />
    case 'faculty': return <Dashboardfaculty />
    case 'admin': return <Dashboardadmin />
    default: return null
  }
}

function canAccess(user: AuthUser, role: AppRole): boolean {
  return user.roles.includes('admin') || user.roles.includes(role)
}

function primaryRole(user: AuthUser): DashboardRole | null {
  if (user.roles.includes('admin')) return 'admin'
  if (user.roles.includes('faculty')) return 'faculty'
  if (user.roles.includes('student')) return 'student'
  return null
}

function App() {
  const [hash, setHash] = useState(() => window.location.hash)
  const [user, setUser] = useState<AuthUser | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [loginBusy, setLoginBusy] = useState(false)
  const [loginError, setLoginError] = useState('')
  const requestedDashboard = getRole(hash)
  const activeDashboard = user
    ? requestedDashboard
      ? (canAccess(user, requestedDashboard) ? requestedDashboard : primaryRole(user))
      : null
    : null
  const dashboard = getDashboard(activeDashboard)
  const contentId = activeDashboard ? `${activeDashboard}-dashboard` : 'center'

  useEffect(() => {
    let active = true
    getCurrentUser()
      .then((currentUser) => {
        if (active) setUser(currentUser)
      })
      .catch((error: unknown) => {
        if (!active) return
        if (axios.isAxiosError(error) && error.response?.status === 401) return
        setLoginError(authError(error))
      })
      .finally(() => {
        if (active) setAuthLoading(false)
      })
    return () => { active = false }
  }, [])

  async function handleLogin(email: string, password: string) {
    setLoginBusy(true)
    setLoginError('')
    try {
      const signedInUser = await login(email, password)
      setUser(signedInUser)
      const nextRole = primaryRole(signedInUser)
      if (nextRole) {
        window.location.hash = `${nextRole}-dashboard`
        setHash(window.location.hash)
      }
    } catch (error) {
      setLoginError(authError(error))
    } finally {
      setLoginBusy(false)
    }
  }

  async function handleLogout() {
    try {
      await logout()
    } finally {
      setUser(null)
      setHash('#center')
      window.location.hash = 'center'
    }
  }

  // Subscribe once, then clean up the listener when this component unmounts.
  useEffect(() => {
    function handleHashChange() {
      setHash(window.location.hash)
    }
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  // React must render the destination before we move focus to it. This helps
  // keyboard and screen-reader users follow page/section changes. tabIndex=-1
  // on the destination allows focus without creating an extra Tab stop.
  useEffect(() => {
    const target = document.getElementById(contentId)
    if (target) {
      target.focus({ preventScroll: true })
      target.scrollIntoView({ block: 'start' })
    }
    document.title = activeDashboard
      ? `${activeDashboard[0].toUpperCase()}${activeDashboard.slice(1)} Dashboard | CSC425FA26`
      : 'San Pedro Junior College | SPJC'
  }, [hash, activeDashboard, contentId])

  if (authLoading) {
    return <main className="auth-page"><p role="status">Checking your session…</p></main>
  }

  if (!user) {
    return <Login busy={loginBusy} error={loginError} onLogin={handleLogin} />
  }

  return (
    <>
      {/* First keyboard stop: bypass repeated navigation. CSS reveals on focus. */}
      <a className="skip-link" href={`#${contentId}`}>Skip to main content</a>
      <nav className="navbar" aria-label="Main navigation">
        <a className="navbar-brand" href="#center">SPJC</a>
        {/* aria-current announces the selected page. CSS also adds an underline
            and border, so selection is communicated by more than color alone. */}
        <ul className="navbar-links">
          <li><a href="#center" aria-current={activeDashboard === null ? 'page' : undefined}>Home</a></li>
          {canAccess(user, 'student') && <li><a href="#student-dashboard" aria-current={activeDashboard === 'student' ? 'page' : undefined}>Student</a></li>}
          {canAccess(user, 'faculty') && <li><a href="#faculty-dashboard" aria-current={activeDashboard === 'faculty' ? 'page' : undefined}>Faculty</a></li>}
          {user.roles.includes('admin') && <li><a href="#admin-dashboard" aria-current={activeDashboard === 'admin' ? 'page' : undefined}>Admin</a></li>}
          <li><button type="button" onClick={() => void handleLogout()}>Log out</button></li>
        </ul>
      </nav>

      {/* Only one main landmark renders at a time, including on the home page. */}
      {dashboard ?? (
        <main id="center" aria-labelledby="home-title" tabIndex={-1}>
          <div className="hero">
            <img src={SPJCLogo} className="base" width="170" height="179" alt="SPJC logo" />
          </div>
          <div>
            <p className="eyebrow">CSC425FA26 Course Project</p>
            <h1 id="home-title">San Pedro Junior College</h1>
            <p>Signed in as {user.email}.</p>
          </div>
        </main>
      )}
    </>
  )
}

export default App
