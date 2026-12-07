import { useEffect, useId, useState, type SubmitEvent } from 'react'
import axios from 'axios'
import './TranscriptCard.css'
import { isStudentsResponse, normalizeName } from './studentLookupApi'
import {
  isTranscript,
  notifyTranscriptUpdated,
  TRANSCRIPT_UPDATED_EVENT,
  type Transcript,
} from './transcriptApi'
import { updateHistory } from './historyApi'

const defaultApiBaseUrl = import.meta.env.VITE_API_BASE_URL
  || `${window.location.protocol}//${window.location.hostname}:3000`

type TranscriptCardAdminProps = {
  id?: string
  apiBaseUrl?: string
}

type ClassCatalogEntry = {
  courseCode: string
  courseTitle: string
  creditHours: number
}

function isClassCatalog(value: unknown): value is { classes: ClassCatalogEntry[] } {
  return typeof value === 'object'
    && value !== null
    && 'classes' in value
    && Array.isArray(value.classes)
    && value.classes.every((course: unknown) =>
      typeof course === 'object'
      && course !== null
      && 'courseCode' in course
      && typeof course.courseCode === 'string'
      && 'courseTitle' in course
      && typeof course.courseTitle === 'string'
      && 'creditHours' in course
      && typeof course.creditHours === 'number'
      && Number.isFinite(course.creditHours),
    )
}

function TranscriptCardAdmin({ id, apiBaseUrl = defaultApiBaseUrl }: TranscriptCardAdminProps) {
  const labelId = useId()
  const [searchText, setSearchText] = useState('1001')
  const [request, setRequest] = useState('1001')
  const [refreshKey, setRefreshKey] = useState(0)
  const [result, setResult] = useState({
    transcript: null as Transcript | null,
    isLoading: true,
    error: '',
  })
  const { transcript, isLoading, error } = result
  const [inputError, setInputError] = useState('')
  const [deletingCourseKey, setDeletingCourseKey] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const [classCatalog, setClassCatalog] = useState<ClassCatalogEntry[]>([])
  const [catalogError, setCatalogError] = useState('')
  const [enrollmentDraft, setEnrollmentDraft] = useState<{ term: string; courseCode: string; grade: string } | null>(null)
  const [enrollmentError, setEnrollmentError] = useState('')
  const [isEnrolling, setIsEnrolling] = useState(false)

  useEffect(() => {
    function handleTranscriptUpdate() {
      setRefreshKey((current) => current + 1)
    }

    window.addEventListener(TRANSCRIPT_UPDATED_EVENT, handleTranscriptUpdate)
    return () => window.removeEventListener(TRANSCRIPT_UPDATED_EVENT, handleTranscriptUpdate)
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    async function getClassCatalog() {
      try {
        const response = await axios.get<unknown>(
          `${apiBaseUrl.replace(/\/$/, '')}/api/classes`,
          { signal: controller.signal, timeout: 15000 },
        )
        if (controller.signal.aborted) return
        if (!isClassCatalog(response.data)) {
          throw new Error('The class catalog returned unexpected data. Please try again.')
        }
        setClassCatalog(response.data.classes)
      } catch (requestError) {
        if (controller.signal.aborted) return
        let message = 'Unable to load the class catalog. Please try again.'
        if (axios.isAxiosError(requestError)) {
          const status = requestError.response?.status
          if (requestError.code === 'ECONNABORTED') {
            message = 'The class catalog request timed out. Please try again.'
          } else if (status) {
            message = `The class catalog request failed (HTTP ${status}). Please try again.`
          } else {
            message = 'Unable to reach the transcript service. Check your connection and try again.'
          }
        } else if (requestError instanceof Error) {
          message = requestError.message
        }
        setCatalogError(message)
      }
    }

    void getClassCatalog()
    return () => controller.abort()
  }, [apiBaseUrl])

  useEffect(() => {
    const controller = new AbortController()
    setResult({ transcript: null, isLoading: true, error: '' })

    async function getTranscript() {
      try {
        let studentID = request
        if (!/^\d{4}$/.test(request)) {
          const studentsResponse = await axios.get<unknown>(
            `${apiBaseUrl.replace(/\/$/, '')}/api/students`,
            { signal: controller.signal, timeout: 15000 },
          )
          if (controller.signal.aborted) return
          if (!isStudentsResponse(studentsResponse.data)) {
            throw new Error('The student service returned unexpected data. Please try again.')
          }

          const matches = studentsResponse.data.students.filter((student) =>
            normalizeName(`${student.firstName} ${student.lastName}`) === normalizeName(request),
          )
          if (matches.length === 0) {
            throw new Error(`No mock student was found with name “${request}”.`)
          }
          if (matches.length > 1) {
            throw new Error(`More than one student matches “${request}”. Search by student ID instead.`)
          }
          studentID = matches[0].studentID
        }

        const response = await axios.get<unknown>(
          `${apiBaseUrl.replace(/\/$/, '')}/api/transcripts/${encodeURIComponent(studentID)}`,
          { signal: controller.signal, timeout: 15000 },
        )
        if (controller.signal.aborted) return
        if (!isTranscript(response.data) || response.data.studentID !== studentID) {
          throw new Error('The transcript service returned unexpected data. Please try again.')
        }
        setResult({ transcript: response.data, isLoading: false, error: '' })
      } catch (requestError) {
        if (controller.signal.aborted) return
        let message = 'Unable to load the transcript. Please try again.'
        if (axios.isAxiosError(requestError)) {
          const status = requestError.response?.status
          if (requestError.code === 'ECONNABORTED') {
            message = 'The transcript request timed out. Please try again.'
          } else if (status === 404) {
            message = `No mock student was found with student ID ${request}.`
          } else if (status) {
            message = `The transcript request failed (HTTP ${status}). Please try again.`
          } else {
            message = 'Unable to reach the transcript service. Check your connection and try again.'
          }
        } else if (requestError instanceof Error) {
          message = requestError.message
        }
        setResult({ transcript: null, isLoading: false, error: message })
      }
    }

    void getTranscript()
    return () => controller.abort()
  }, [apiBaseUrl, request, refreshKey])

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isLoading) return

    const query = searchText.trim()
    if (!query) {
      setInputError('Enter a four-digit student ID or a student’s full name.')
      return
    }
    if (/^\d+$/.test(query) && !/^\d{4}$/.test(query)) {
      setInputError('Student IDs must contain exactly four digits.')
      return
    }
    if (!/^\d{4}$/.test(query) && query.split(/\s+/).length < 2) {
      setInputError('Enter a student’s full name, such as Avery Morgan.')
      return
    }

    setInputError('')
    setDeleteError('')
    if (query === request) {
      setRefreshKey((current) => current + 1)
    } else {
      setRequest(query)
    }
  }

  async function deleteCourse(term: string, courseCode: string, courseTitle: string) {
    if (!transcript || deletingCourseKey) return

    const confirmed = window.confirm(
      `Remove ${courseCode} - ${courseTitle} from ${transcript.firstName} ${transcript.lastName}'s ${term} transcript? This will unenroll the student and recalculate GPA.`,
    )
    if (!confirmed) return

    const courseKey = `${term}:${courseCode}`
    setDeletingCourseKey(courseKey)
    setDeleteError('')

    try {
      const response = await axios.delete<unknown>(
        `${apiBaseUrl.replace(/\/$/, '')}/api/transcripts/${encodeURIComponent(transcript.studentID)}/courses`,
        { data: { courseCode, term }, timeout: 15000 },
      )
      if (!isTranscript(response.data) || response.data.studentID !== transcript.studentID) {
        throw new Error('The transcript service returned unexpected data after removing the class.')
      }

      const updatedSemester = response.data.semesters.find((semester) => semester.term === term)
      if (!updatedSemester || updatedSemester.courses.some((course) => course.courseCode === courseCode)) {
        throw new Error('The transcript service response did not confirm the class removal.')
      }

      setResult({ transcript: response.data, isLoading: false, error: '' })
      notifyTranscriptUpdated()
      try {
        await updateHistory(
          `Dropped ${transcript.firstName} ${transcript.lastName} from ${courseTitle} for ${term}.`,
        )
      } catch (historyError) {
        const detail = historyError instanceof Error ? historyError.message : 'Unknown history error.'
        setDeleteError(`Class dropped, but history logging failed: ${detail}`)
      }
    } catch (requestError) {
      let message = 'Unable to remove the class from this transcript. Please try again.'
      if (axios.isAxiosError(requestError)) {
        const status = requestError.response?.status
        if (requestError.code === 'ECONNABORTED') {
          message = 'The class removal request timed out. Please try again.'
        } else if (status) {
          message = `The class removal request failed (HTTP ${status}). Please try again.`
        } else {
          message = 'Unable to reach the transcript service. Check your connection and try again.'
        }
      } else if (requestError instanceof Error) {
        message = requestError.message
      }
      setDeleteError(message)
    } finally {
      setDeletingCourseKey('')
    }
  }

  async function enrollCourse(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!transcript || !enrollmentDraft || isEnrolling) return

    const { term, courseCode, grade } = enrollmentDraft
    const catalogCourse = classCatalog.find((course) => course.courseCode === courseCode)
    if (!catalogCourse || !grade) {
      setEnrollmentError('Choose a class and grade before enrolling the student.')
      return
    }

    setIsEnrolling(true)
    setEnrollmentError('')
    try {
      const response = await axios.post<unknown>(
        `${apiBaseUrl.replace(/\/$/, '')}/api/transcripts/${encodeURIComponent(transcript.studentID)}/courses`,
        { courseCode, term, grade },
        { timeout: 15000 },
      )
      if (!isTranscript(response.data) || response.data.studentID !== transcript.studentID) {
        throw new Error('The transcript service returned unexpected data after enrollment.')
      }

      const updatedSemester = response.data.semesters.find((semester) => semester.term === term)
      const enrolledCourse = updatedSemester?.courses.find((course) => course.courseCode === courseCode)
      if (
        !enrolledCourse
        || enrolledCourse.grade !== grade
        || enrolledCourse.creditHours !== catalogCourse.creditHours
      ) {
        throw new Error('The transcript service response did not confirm the enrollment.')
      }

      setResult({ transcript: response.data, isLoading: false, error: '' })
      setEnrollmentDraft(null)
      notifyTranscriptUpdated()
      try {
        await updateHistory(
          `Enrolled ${transcript.firstName} ${transcript.lastName} in ${catalogCourse.courseTitle} for ${term}.`,
        )
      } catch (historyError) {
        const detail = historyError instanceof Error ? historyError.message : 'Unknown history error.'
        setEnrollmentError(`Enrollment succeeded, but history logging failed: ${detail}`)
      }
    } catch (requestError) {
      let message = 'Unable to enroll the student in this class. Please try again.'
      if (axios.isAxiosError(requestError)) {
        const status = requestError.response?.status
        if (requestError.code === 'ECONNABORTED') {
          message = 'The enrollment request timed out. Please try again.'
        } else if (status === 409) {
          message = 'The student is already enrolled in this class for this term.'
        } else if (status) {
          message = `The enrollment request failed (HTTP ${status}). Please try again.`
        } else {
          message = 'Unable to reach the transcript service. Check your connection and try again.'
        }
      } else if (requestError instanceof Error) {
        message = requestError.message
      }
      setEnrollmentError(message)
    } finally {
      setIsEnrolling(false)
    }
  }

  let status = 'No transcript loaded.'
  if (isLoading) status = `Loading transcript for ${request}…`
  else if (transcript) status = `Transcript loaded for ${transcript.firstName} ${transcript.lastName}.`

  return (
    <section id={id} className="transcript-card" aria-labelledby={`${labelId}-heading`} tabIndex={-1}>
      <h2 id={`${labelId}-heading`}>Student Transcripts</h2>
      <p>Search mock student records by student ID or full name. Add or remove term enrollments; GPA and earned credits are recalculated from grades.</p>

      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor={`${labelId}-student-search`}>Student ID or full name</label>
        <div className="transcript-card-controls">
          <input
            id={`${labelId}-student-search`}
            name="studentSearch"
            type="text"
            autoComplete="off"
            value={searchText}
            onChange={(event) => {
              setSearchText(event.target.value)
              setInputError('')
            }}
            aria-describedby={`${labelId}-help${inputError ? ` ${labelId}-input-error` : ''}`}
            aria-invalid={inputError ? true : undefined}
          />
          <button type="submit" disabled={isLoading}>{isLoading ? 'Loading…' : 'Load transcript'}</button>
        </div>
        <p id={`${labelId}-help`} className="transcript-card-help">Enter a four-digit ID or a full name, such as Avery Morgan.</p>
        {inputError && <p id={`${labelId}-input-error`} className="transcript-card-error" role="alert">{inputError}</p>}
      </form>

      <p className="transcript-card-status" role="status">{status}</p>
      {error && <p className="transcript-card-error" role="alert">{error}</p>}
      {deleteError && <p className="transcript-card-error" role="alert">{deleteError}</p>}
      {catalogError && <p className="transcript-card-error" role="alert">{catalogError}</p>}
      {enrollmentError && <p className="transcript-card-error" role="alert">{enrollmentError}</p>}

      {transcript && (
        <div className="transcript-card-record">
          <header>
            <h3>{transcript.firstName} {transcript.lastName}</h3>
            <p>{transcript.institution}</p>
            <p>Student ID: {transcript.studentID} · {transcript.major}</p>
            {transcript.isMockData && <p className="transcript-card-help">Mock transcript · Not an official academic record</p>}
          </header>

          {transcript.semesters.map((semester, semesterIndex) => {
            const availableClasses = classCatalog.filter((course) =>
              !semester.courses.some((enrolledCourse) => enrolledCourse.courseCode === course.courseCode),
            )
            const draft = enrollmentDraft?.term === semester.term ? enrollmentDraft : null

            return (
              <div className="transcript-card-semester" key={semester.term}>
                <div className="transcript-card-table-scroll" role="region" aria-label={`${semester.term} courses`} tabIndex={0}>
                  <table>
                    <caption>{semester.term}</caption>
                    <thead>
                      <tr>
                        <th scope="col">Course</th>
                        <th scope="col">Title</th>
                        <th scope="col">Credits</th>
                        <th scope="col">Grade</th>
                        <th scope="col" className="transcript-card-action-column"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {semester.courses.map((course) => (
                        <tr key={course.courseCode}>
                          <th scope="row">{course.courseCode}</th>
                          <td>{course.courseTitle}</td>
                          <td>{course.creditHours}</td>
                          <td>{course.grade}</td>
                          <td className="transcript-card-action-column">
                            <button
                              type="button"
                              className="transcript-card-delete"
                              aria-label={`Unenroll ${transcript.firstName} ${transcript.lastName} from ${course.courseCode} in ${semester.term}`}
                              disabled={Boolean(deletingCourseKey)}
                              onClick={() => { void deleteCourse(semester.term, course.courseCode, course.courseTitle) }}
                            >
                              {deletingCourseKey === `${semester.term}:${course.courseCode}` ? '…' : '×'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="transcript-card-term-summary">
                  Term GPA: <strong>{semester.gpa.toFixed(2)}</strong>
                  {' · '}Credits attempted: {semester.creditsAttempted}
                  {' · '}Credits earned: {semester.creditsEarned}
                </p>
                {draft ? (
                  <form className="transcript-card-enrollment-form" onSubmit={(event) => { void enrollCourse(event) }}>
                    <label htmlFor={`${labelId}-class-${semesterIndex}`}>Class</label>
                    <select
                      id={`${labelId}-class-${semesterIndex}`}
                      value={draft.courseCode}
                      onChange={(event) => {
                        setEnrollmentDraft({ ...draft, courseCode: event.target.value })
                        setEnrollmentError('')
                      }}
                      required
                    >
                      <option value="">Choose a class</option>
                      {availableClasses.map((course) => (
                        <option key={course.courseCode} value={course.courseCode}>
                          {course.courseCode} - {course.courseTitle}
                        </option>
                      ))}
                    </select>

                    <label htmlFor={`${labelId}-grade-${semesterIndex}`}>Grade</label>
                    <select
                      id={`${labelId}-grade-${semesterIndex}`}
                      value={draft.grade}
                      onChange={(event) => {
                        setEnrollmentDraft({ ...draft, grade: event.target.value })
                        setEnrollmentError('')
                      }}
                      required
                    >
                      <option value="">Choose a grade</option>
                      {['A', 'B', 'C', 'D', 'F'].map((grade) => (
                        <option key={grade} value={grade}>{grade}</option>
                      ))}
                    </select>

                    <div className="transcript-card-enrollment-actions">
                      <button type="submit" disabled={isEnrolling || !classCatalog.length}>
                        {isEnrolling ? 'Enrolling…' : 'Save enrollment'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEnrollmentDraft(null)
                          setEnrollmentError('')
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <button
                      type="button"
                      className="transcript-card-enroll-button"
                      disabled={Boolean(catalogError) || !classCatalog.length || !availableClasses.length}
                      onClick={() => {
                        setEnrollmentDraft({ term: semester.term, courseCode: '', grade: '' })
                        setEnrollmentError('')
                      }}
                    >
                      Enroll
                    </button>
                    {!catalogError && !classCatalog.length && <p className="transcript-card-help">Loading class catalog…</p>}
                    {!availableClasses.length && classCatalog.length > 0 && (
                      <p className="transcript-card-help">All catalog classes are already enrolled for this term.</p>
                    )}
                  </>
                )}
              </div>
            )
          })}

          <dl className="transcript-card-summary">
            <div><dt>Cumulative GPA</dt><dd>{transcript.summary.cumulativeGPA.toFixed(2)}</dd></div>
            <div><dt>Credits attempted</dt><dd>{transcript.summary.creditsAttempted}</dd></div>
            <div><dt>Credits earned</dt><dd>{transcript.summary.creditsEarned}</dd></div>
          </dl>
          <p className="transcript-card-help">GPA is weighted by credit hours on a 4.0 scale. F grades count toward attempted credits but earn no credits.</p>
        </div>
      )}
    </section>
  )
}

export default TranscriptCardAdmin
