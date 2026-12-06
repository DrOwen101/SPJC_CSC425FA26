import { useEffect, useState, type SubmitEvent } from 'react'
import { createCourse, deleteCourse, getCourse, updateCourse, courseError, type Course, type CourseInput } from './courseAPI'

function emptyCourse(): CourseInput{
    return{
        course_code: '', 
        title: '', 
        default_credit_hours: 0,
        is_active: true   
    }
}

type CourseRecordsProps = {
    id?: string
    selection?:{courseId:number; requestKey:number}
    onChange?: () => void
}

export default function Courses({id, selection, onChange}:CourseRecordsProps){
    const selectedId= selection?.courseId
    const selectionRequest = selection?.requestKey
    const[selected,setSelected]= useState<Course|null>(null)
    const[draft, setDraft]=useState<CourseInput>(emptyCourse)
    const [lookupId, setLookupId] = useState('')
    const [busy, setBusy] = useState(true)
    const [error, setError] = useState('')
    const [message, setMessage] = useState('Loading student records…')
    const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() =>{
    const controller = new AbortController()
    setBusy(true)
    setError('')
    setSelected(null)
    setDraft(emptyCourse())
    setConfirmDelete(false)
    setMessage('Loading course records…')
    async function loadForm() {
        try{
            const course = selectedId === undefined? undefined: await getCourse(selectedId, controller.signal)
            if (controller.signal.aborted) return
            if(course){
                selectCourse(course)
                setMessage(`Retrieved course #${course.id} from the database`)
            }else{
                setMessage('Course records loaded.')
            }
        }catch(error){
            if(controller.signal.aborted) return
            setError(courseError(error))
            setMessage('')
        }finally{
            if(!controller.signal.aborted){
                setBusy(false)
            }
        }
    }

    void loadForm()
    return() => controller.abort()
  }, [selectedId, selectionRequest])

  function selectCourse(course: Course){
    setSelected(course)
    setDraft({
        course_code: course.course_code, 
        title: course.title, 
        default_credit_hours: course.default_credit_hours,
        is_active: course.is_active        
    })
    setLookupId(String(course.id))
    setConfirmDelete(false)
  }

  async function runCourseAction(action:()=>Promise<void>){
    if (busy) return
     setBusy(true)
     setError('')
     setMessage('Working…')
     try {
       await action()
     } catch (error) {
       setError(courseError(error))
       setMessage('')
     } finally {
       setBusy(false)
     }
   }

   function newCourse(){
    setSelected(null)
    setDraft(emptyCourse())
    setConfirmDelete(false)
    setError('')
    setMessage('Enter a new fictional course')
   }

   async function retrieve(id: number){
    await runCourseAction(async() =>{
        setSelected(null)
        setDraft(emptyCourse())
        setConfirmDelete(false)
        const course = await getCourse(id)
        selectCourse(course)
        setMessage(`Retrieved course #${id} from the database.`)
    })
   }

   async function handleLookup(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    await retrieve(Number(lookupId))
  }

  async function save(event:SubmitEvent<HTMLFormElement>){
    event.preventDefault()
    await runCourseAction(async() =>{
        let saved:Course
        if(selected){
            saved= await updateCourse(selected.id,draft)
        }else{
            saved = await createCourse(draft)
        }
        selectCourse(saved)
        onChange?.()
        setMessage(`${selected ? 'Updated' : 'Created'} course #${saved.id}. Retrieve by ID to read it again.`)
    })
  }

  async function remove(){
    if(!selected) return
    const id = selected.id
    await runCourseAction(async() =>{
        await deleteCourse(id)
        onChange?.()
        setSelected(null)
        setDraft(emptyCourse())
        setConfirmDelete(false)
        setMessage(`Deleted course #${id}. Retrieve by ID to verify it no longer exists.`)
    })
  }

  return(
    <section id={id} className="dashboard-card student-records" aria-labelledby={`records-heading`} tabIndex={-1}>
      <div className="records-heading-row">
        <div><h2 id={`records-heading`}>Course records</h2><p>Create, retrieve, edit, and delete fictional course records.</p></div>
      </div>
      <p role="status" aria-live="polite">{message}</p>
      {error && <p role="alert" className="field-error">{error}</p>}

      <form className="records-lookup" onSubmit={handleLookup}>
        <label htmlFor={`record-lookup-id`}>Course record ID</label>
        <input id={`record-lookup-id`} type="number" required min="1" max="2147483647" step="1"
          value={lookupId} disabled={busy} onChange={(event) => setLookupId(event.target.value)} />
        <button disabled={busy} type="submit">Retrieve by ID</button>
      </form>

      <h3>{selected ? `Edit course #${selected.id}` : 'New course'}</h3>
      {selected && <dl className="records-saved" aria-label="Saved course details">
        <div><dt>Saved name</dt><dd>{selected.course_code}</dd></div>
        <div><dt>Saved email</dt><dd>{selected.title}</dd></div>
        <div><dt>Saved major</dt><dd>{selected.default_credit_hours}</dd></div>
        <div><dt>Saved status</dt><dd>{selected.is_active ? 'Active' : 'Inactive'}</dd></div>
      </dl>}
      <form onSubmit={save}>
        <fieldset disabled={busy}>
          <legend>Student information</legend>
          <div className="records-fields">
            <label htmlFor={`record-first`}>Course Code<input id={`record-first`} required maxLength={60} value={draft.course_code}
              onChange={(event) => setDraft({ ...draft, course_code: event.target.value })} /></label>
            <label htmlFor={`record-last`}>Title<input id={`-record-last`} required maxLength={60} value={draft.title}
              onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></label>
            <label htmlFor={`record-email`}>Default Credit Hours<input id={`record-email`} type="number" min="0.25" max="12" step="0.25" required value={draft.default_credit_hours || ''}
              onChange={(event) => setDraft({ ...draft, default_credit_hours: Number(event.target.value) })} /></label>
            <label className="records-checkbox" htmlFor={`record-active`}><input id={`record-active`} type="checkbox" checked={draft.is_active}
              onChange={(event) => setDraft({ ...draft, is_active: event.target.checked })} />Active course</label>
          </div>
          <div className="records-actions">
            <button type="submit">{selected ? 'Save changes' : 'Create course'}</button>
            {selected && <button type="button" onClick={newCourse}>New course</button>}
            {selected && !confirmDelete && <button type="button" className="records-delete" onClick={() => setConfirmDelete(true)}>Delete record</button>}
          </div>
          {confirmDelete && selected && <div className="records-confirm">
            <p>Delete course #{selected.id}, {selected.course_code}: {selected.title}? This permanently removes the record.</p>
            <div className="records-actions"><button type="button" className="records-delete" onClick={remove}>Confirm delete</button>
              <button type="button" onClick={() => setConfirmDelete(false)}>Cancel delete</button></div>
          </div>}
        </fieldset>
      </form>
    </section>
  )
}