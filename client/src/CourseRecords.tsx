import { useEffect, useId, useState, type SubmitEvent } from 'react'
import { createCourseRecord, deleteCourseRecord, getCourseRecord,
  listCourseRecords,
  courseRecordsError, updateCourseRecord, type Course, type CourseRecord } from './facultyCoursesAPI'

function emptyCourse(): Course {
  return {
    courseTitle: '',
    sectionNumber: '',
    instructor: '',
    enrollment: 0,
    seats: 0,
    courseMaterials: '',
  }
}

type CourseRecordsProps = {
  id?: string
  selection?: { crn: number; requestKey: number }
  onChange?: () => void
}

export default function CoourseRecords({ id, selection, onChange }: CourseRecordsProps) {
  const labelId = useId()
  const selectedId = selection?.crn
  const selectionRequest = selection?.requestKey
 const [courses, setCourses] = useState<Course[]>([])
  const [selected, setSelected] = useState<CourseRecord | null>(null)
  const [draft, setDraft] = useState<Course>(emptyCourse)
  const [lookupId, setLookupId] = useState('')
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('Loading course records…')
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    setBusy(true)
    setError('')
    setSelected(null)
    setDraft(emptyCourse())
    setConfirmDelete(false)
    setMessage('Loading course records…')
    async function loadForm() {
      try {
        // These independent requests can run together. Promise.all waits for both.
        const [options, course] = await Promise.all([
          listCourseRecords(controller.signal),
          selectedId === undefined ? undefined : getCourseRecord(selectedId, controller.signal),
        ])
        if (controller.signal.aborted) return

        setCourses(options)
        if (course) {
          selectCourse(course)
          setMessage(`Retrieved course #${course.crn} from the database.`)
        } else {
          setMessage('Course records loaded.')
        }
      } catch (error) {
        if (controller.signal.aborted) return

        setError(courseRecordsError(error))
        setMessage('')
      } finally {
        if (!controller.signal.aborted) {
          setBusy(false)
        }
      }
    }

    void loadForm()
    return () => controller.abort()
  }, [selectedId, selectionRequest])

  function selectCourse(course: CourseRecord) {
    setSelected(course)
    // Only writable fields belong in POST/PUT bodies; IDs and timestamps are server-owned.
    setDraft({
      courseTitle: course.courseTitle,
      sectionNumber: course.sectionNumber,
      instructor: course.instructor,
      enrollment: course.enrollment,
      seats: course.seats,
      courseMaterials: course.courseMaterials,
    })
    setLookupId(String(course.crn))
    setConfirmDelete(false)
  }

  // Each action supplies its API call. This helper handles the shared UI steps:
  // show progress, await the action, display errors, and enable the form again.
  async function runCourseAction(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setError('')
    setMessage('Working…')
    try {
      await action()
    } catch (error) {
      setError(courseRecordsError(error))
      setMessage('')
    } finally {
      setBusy(false)
    }
  }

  function newCourse() {
    setSelected(null)
    setDraft(emptyCourse())
    setConfirmDelete(false)
    setError('')
    setMessage('Enter a new fictional course.')
  }

  async function retrieve(id: number) {
    await runCourseAction(async () => {
      // Clear stale details so a failed lookup cannot display the previous course.
      setSelected(null)
      setDraft(emptyCourse())
      setConfirmDelete(false)
      const course = await getCourseRecord(id)
      selectCourse(course)
      setMessage(`Retrieved course #${course.crn} from the database.`)
    })
  }

  async function handleLookup(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    await retrieve(Number(lookupId))
  }

  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    await runCourseAction(async () => {
      let saved: CourseRecord
      if (selected) {
        saved = await updateCourseRecord(selected.crn, draft)
      } else {
        saved = await createCourseRecord(draft)
      }
      selectCourse(saved)
      onChange?.()
      setMessage(`${selected ? 'Updated' : 'Created'} course #${saved.crn}. Retrieve by ID to read it again.`)
    })
  }

  async function remove() {
    if (!selected) return
    const id = selected.crn
    await runCourseAction(async () => {
      await deleteCourseRecord(id)
      onChange?.()
      setSelected(null)
      setDraft(emptyCourse())
      setConfirmDelete(false)
      setMessage(`Deleted course #${id}. Retrieve by ID to verify it no longer exists.`)
    })
  }

  return (
    <section id={id} className="dashboard-card course-records" aria-labelledby={`${labelId}-records-heading`} tabIndex={-1}>
      <div className="records-heading-row">
        <div><h2 id={`${labelId}-records-heading`}>Course records</h2><p>Create, retrieve, edit, and delete fictional course records.</p></div>
      </div>
      <p role="status" aria-live="polite">{message}</p>
      {error && <p role="alert" className="field-error">{error}</p>}

      <form className="records-lookup" onSubmit={handleLookup}>
        <label htmlFor={`${labelId}-record-lookup-id`}>Course record ID</label>
        <input id={`${labelId}-record-lookup-id`} type="number" required min="1" max="2147483647" step="1"
          value={lookupId} disabled={busy} onChange={(event) => setLookupId(event.target.value)} />
        <button disabled={busy} type="submit">Retrieve by ID</button>
      </form>

      <h3>{selected ? `Edit course #${selected.crn}` : 'New course'}</h3>
      {selected && <dl className="records-saved" aria-label="Saved course details">
        <div><dt>Saved course title</dt><dd>{selected.courseTitle}</dd></div>
        <div><dt>Saved section number</dt><dd>{selected.sectionNumber}</dd></div>
        <div><dt>Saved instructor</dt><dd>{selected.instructor}</dd></div>
        <div><dt>Saved enrollment capacity</dt><dd>{selected.enrollment} / {selected.seats}</dd></div>
        <div><dt>Saved course materials</dt><dd>{selected.courseMaterials}</dd></div>
      </dl>}
      <form onSubmit={save}>
        <fieldset disabled={busy}>
          <legend>Course information</legend>
          <div className="records-fields">
            <label htmlFor={`${labelId}-record-first`}>Course title<input id={`${labelId}-record-first`} required maxLength={50} value={draft.courseTitle}
              onChange={(event) => setDraft({ ...draft, courseTitle: event.target.value })} /></label>
            <label htmlFor={`${labelId}-record-last`}>Section Number<input id={`${labelId}-record-last`} required maxLength={50} value={draft.sectionNumber}
              onChange={(event) => setDraft({ ...draft, sectionNumber: event.target.value })} /></label>
            <label htmlFor={`${labelId}-record-major`}>Instructor<input id={`${labelId}-record-major`} required maxLength={50} value={draft.instructor}
              onChange={(event) => setDraft({ ...draft, instructor: event.target.value })} /></label>
            <label htmlFor={`${labelId}-record-course`}>Enrollment<input id={`${labelId}-record-course`} type="number" min="1" max="2100" step="1" required value={draft.enrollment || ''}
              onChange={(event) => setDraft({ ...draft, enrollment: Number(event.target.value) })} /></label>
            <label htmlFor={`${labelId}-record-year`}>Seats<input id={`${labelId}-record-year`} type="number" min="2000" max="2100" step="1" required value={draft.seats || ''}
              onChange={(event) => setDraft({ ...draft, seats: Number(event.target.value) })} /></label>
            <label htmlFor={`${labelId}-record-major`}>Course Materials<input id={`${labelId}-record-major`} required maxLength={50} value={draft.courseMaterials}
              onChange={(event) => setDraft({ ...draft, courseMaterials: event.target.value })} /></label>
          </div>
          <div className="records-actions">
            <button type="submit" disabled={courses.length === 0}>{selected ? 'Save changes' : 'Create course'}</button>
            {selected && <button type="button" onClick={newCourse}>New course</button>}
            {selected && !confirmDelete && <button type="button" className="records-delete" onClick={() => setConfirmDelete(true)}>Delete record</button>}
          </div>
          {confirmDelete && selected && <div className="records-confirm">
            <p>Delete course #{selected.crn}, {selected.courseTitle} {selected.sectionNumber}? This permanently removes the record.</p>
            <div className="records-actions"><button type="button" className="records-delete" onClick={remove}>Confirm delete</button>
              <button type="button" onClick={() => setConfirmDelete(false)}>Cancel delete</button></div>
          </div>}
        </fieldset>
      </form>
    </section>
  )
}