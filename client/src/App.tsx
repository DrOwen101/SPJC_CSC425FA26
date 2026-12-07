import { useCallback, useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react'
import SPJCLogo from './assets/SPJCLogo.jpg'
import Dashboardadmin from './Dashboardadmin'
import Dashboardfaculty from './Dashboardfaculty'
import Dashboardstudent from './Dashboardstudent'
import { PopOutWindow } from './PopOutWindow'
import { verifyAdminCode } from './adminCodeAPI'
import { verifyInstructorCode } from './instructorCodeAPI'

// A union type restricts role values to these three strings.
type DashboardRole = 'student' | 'faculty' | 'admin'

// Match both page links and section links, so refresh and Back/Forward work.
// These IDs must match the id attributes in the three dashboard components.
function getRole(hash: string): DashboardRole | null {
  const id = hash.slice(1)
  if (['student-dashboard', 'all-students', 'weather', 'student-records', 'student-lookup', 'gpa', 'attendance', 'transcript'].includes(id)) return 'student'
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

function App() {
  const [hash, setHash] = useState(() => window.location.hash)
  const [isFacultyAuthorized, setIsFacultyAuthorized] = useState(false)
  const [isAdminAuthorized, setIsAdminAuthorized] = useState(false)
  const requestedDashboard = getRole(hash)
  const activeDashboard = (requestedDashboard === 'faculty' && !isFacultyAuthorized)
    || (requestedDashboard === 'admin' && !isAdminAuthorized)
    ? null
    : requestedDashboard
  const dashboard = getDashboard(activeDashboard)
  const contentId = activeDashboard ? `${activeDashboard}-dashboard` : 'center'
  const [isAccessOpen, setIsAccessOpen] = useState(false)
  const [accessRole, setAccessRole] = useState<'faculty' | 'admin' | null>(null)
  const [accessCode, setAccessCode] = useState('')
  const [verificationMessage, setVerificationMessage] = useState('')
  const [isVerifyingCode, setIsVerifyingCode] = useState(false)
  const [popupError, setPopupError] = useState('')
  const popupWindow = useRef<Window | null>(null)
  const activePopupWindow = isAccessOpen ? popupWindow.current : null

  const closeAccess = useCallback(() => {
    popupWindow.current = null
    setIsAccessOpen(false)
    setAccessRole(null)
    setAccessCode('')
    setVerificationMessage('')
  }, [])

  function openAccess(event: MouseEvent<HTMLAnchorElement>, role: 'faculty' | 'admin') {
    event.preventDefault()
    if (role === 'faculty') setIsFacultyAuthorized(false)
    else setIsAdminAuthorized(false)
    if (window.location.hash !== '#center') window.location.hash = '#center'

    if (popupWindow.current && !popupWindow.current.closed) {
      setAccessRole(role)
      setAccessCode('')
      setVerificationMessage('')
      popupWindow.current.focus()
      return
    }

    const newWindow = window.open('', `${role}-access`, 'width=520,height=420,resizable=yes,scrollbars=yes')
    if (!newWindow) {
      setPopupError('The pop-up was blocked. Allow pop-ups for this site and try again.')
      return
    }

    newWindow.document.title = role === 'faculty' ? 'Faculty Access' : 'Admin Access'
    popupWindow.current = newWindow
    setPopupError('')
    setAccessRole(role)
    setAccessCode('')
    setVerificationMessage('')
    setIsAccessOpen(true)
  }

  async function handleAccessCodeSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isVerifyingCode || !accessRole) return

    setIsVerifyingCode(true)
    setVerificationMessage('')
    try {
      const isValid = accessRole === 'faculty'
        ? await verifyInstructorCode(accessCode)
        : await verifyAdminCode(accessCode)
      if (!isValid) {
        if (accessRole === 'faculty') setIsFacultyAuthorized(false)
        else setIsAdminAuthorized(false)
        setAccessCode('')
        setVerificationMessage('Access Denied')
        if (window.location.hash !== '#center') window.location.hash = '#center'
        return
      }

      const role = accessRole
      if (role === 'faculty') setIsFacultyAuthorized(true)
      else setIsAdminAuthorized(true)
      closeAccess()
      const destination = `#${role}-dashboard`
      if (window.location.hash !== destination) window.location.hash = destination
    } catch {
      setVerificationMessage(`Unable to verify the ${accessRole} code. Check the connection and try again.`)
    } finally {
      setIsVerifyingCode(false)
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
    if ((requestedDashboard === 'faculty' && !isFacultyAuthorized)
      || (requestedDashboard === 'admin' && !isAdminAuthorized)) {
      if (window.location.hash !== '#center') window.location.hash = '#center'
      return
    }

    const target = document.getElementById(hash.slice(1))
    if (target) {
      target.focus({ preventScroll: true })
      target.scrollIntoView({ block: 'start' })
    }
    document.title = activeDashboard
      ? `${activeDashboard[0].toUpperCase()}${activeDashboard.slice(1)} Dashboard | CSC425FA26`
      : 'San Pedro Junior College | SPJC'
  }, [hash, activeDashboard, requestedDashboard, isFacultyAuthorized, isAdminAuthorized])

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
          <li><a href="#student-dashboard" aria-current={activeDashboard === 'student' ? 'page' : undefined}>Student</a></li>
          <li><a href="#faculty-dashboard" aria-current={activeDashboard === 'faculty' ? 'page' : undefined}
            onClick={(event) => openAccess(event, 'faculty')}>Faculty</a></li>
          <li><a href="#admin-dashboard" aria-current={activeDashboard === 'admin' ? 'page' : undefined}
            onClick={(event) => openAccess(event, 'admin')}>Admin</a></li>
        </ul>
      </nav>
      {popupError && <p role="alert" className="field-error">{popupError}</p>}
      {activePopupWindow && accessRole && (
        <PopOutWindow
          popupWindow={activePopupWindow}
          title={accessRole === 'faculty' ? 'Faculty Access' : 'Admin Access'}
          onClose={closeAccess}
        >
          <main className="faculty-access" aria-labelledby={`${accessRole}-access-heading`}>
            <h1 id={`${accessRole}-access-heading`}>
              {accessRole === 'faculty' ? 'Faculty Dashboard Access' : 'Admin Dashboard Access'}
            </h1>
            <p>
              {accessRole === 'faculty'
                ? 'Enter your instructor code to continue.'
                : 'Enter your four-digit admin code to continue.'}
            </p>
            <form onSubmit={handleAccessCodeSubmit}>
              <label htmlFor={`${accessRole}-access-code`}>
                {accessRole === 'faculty' ? 'Instructor code' : 'Admin code'}
              </label>
              <input
                id={`${accessRole}-access-code`}
                type="password"
                autoComplete="off"
                maxLength={4}
                inputMode={accessRole === 'admin' ? 'numeric' : undefined}
                pattern={accessRole === 'admin' ? '[0-9]{4}' : undefined}
                required
                value={accessCode}
                disabled={isVerifyingCode}
                onChange={(event) => setAccessCode(event.target.value)}
              />
              <button type="submit" disabled={isVerifyingCode}>
                {isVerifyingCode ? 'Checking…' : 'Continue'}
              </button>
              <button type="button" disabled={isVerifyingCode} onClick={closeAccess}>Cancel</button>
            </form>
            {verificationMessage && <p role="alert">{verificationMessage}</p>}
          </main>
        </PopOutWindow>
      )}

      {/* Only one main landmark renders at a time, including on the home page. */}
      {dashboard ?? (
        <main id="center" aria-labelledby="home-title" tabIndex={-1}>
          <div className="hero">
            <img src={SPJCLogo} className="base" width="170" height="179" alt="SPJC logo" />
          </div>
          <div>
            <p className="eyebrow">CSC425FA26 Course Project</p>
            <h1 id="home-title">San Pedro Junior College</h1>
            <p>Choose Student, Faculty, or Admin to explore a dashboard.</p>
          </div>
        </main>
      )}
    </>
  )
}

export default App