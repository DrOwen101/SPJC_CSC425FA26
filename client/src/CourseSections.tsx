import { useEffect, useState, type SubmitEvent } from 'react'
import { createCourseSection, deleteCourseSection, getCourseSection, updateCourseSection, courseSectionError, type CourseSection, type CourseSectionInput } from './courseSectionsAPI.ts'
import {listAcademicTerms, type AcademicTerm} from './studentRecordsApi.ts'
import{ listFaculty, type Faculty} from './facultyAPI.ts' 
import { listCourses, type Course } from './courseAPI.ts'
import{listGradingSchemes, type GradingScheme} from './gradingSchemeAPI.ts'

const deliveryModes = [
  { value: 'in_person', label: 'In person' },
  { value: 'online', label: 'Online' },
  { value: 'hybrid', label: 'Hybrid' },
]

function emptyCourseSection(): CourseSectionInput{
    return{
        course_id: 0, 
        term_id: 0, 
        section_number: '',
        instructor_id: 0, 
        grading_scheme_id: 0, 
        course_code_snapshot: '',
        title_snapshot: '',
        credit_hours: 0,
        capacity: 0, 
        delivery_mode: '',   
    }
}

type CourseSectionRecordsProps = {
    id?: string
    selection?:{courseId:number; requestKey:number}
    onChange?: () => void
}

export default function CourseSections({id, selection, onChange}:CourseSectionRecordsProps){
    const selectedId= selection?.courseId
    const selectionRequest = selection?.requestKey
    const[selected,setSelected]= useState<CourseSection|null>(null)
    const[draft, setDraft]=useState<CourseSectionInput>(emptyCourseSection)
    const [lookupId, setLookupId] = useState('')
    const [busy, setBusy] = useState(true)
    const [error, setError] = useState('')
    const [message, setMessage] = useState('Loading student records…')
    const [confirmDelete, setConfirmDelete] = useState(false)
    const [courses, setCourses]=useState<Course[]>()
    const [terms,setTerms]=useState<AcademicTerm[]>()
    const [gradingSchemes,setGradingSchemes]=useState<GradingScheme[]>()
    const [instructors,setInstructors]=useState<Faculty[]>()

  useEffect(() =>{
    const controller = new AbortController()
    setBusy(true)
    setError('')
    setSelected(null)
    setDraft(emptyCourseSection())
    setConfirmDelete(false)
    setMessage('Loading course records…')
    async function loadForm() {
        try{
            const [courses, gradingSchemes, terms, faculty, courseSection] = await Promise.all([
                      listCourses(controller.signal),
                      listGradingSchemes(controller.signal),
                      listAcademicTerms(controller.signal),
                      listFaculty(controller.signal),
                      selectedId === undefined ? undefined : getCourseSection(selectedId, controller.signal),
                    ])
            if (controller.signal.aborted) return
            setCourses(courses)
            setGradingSchemes(gradingSchemes)
            setTerms(terms)
            setInstructors(faculty)

            if(courseSection){
                selectCourse(courseSection)
                setMessage(`Retrieved course section #${courseSection.id} from the database`)
            }else{
                setMessage('Course section records loaded.')
            }
        }catch(error){
            if(controller.signal.aborted) return
            setError(courseSectionError(error))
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

  function selectCourse(courseSection: CourseSection){
    setSelected(courseSection)
    setDraft({
        course_id: courseSection.course_id, 
        term_id: courseSection.term_id, 
        section_number: courseSection.section_number,
        instructor_id: courseSection.instructor_id, 
        grading_scheme_id: courseSection.grading_scheme_id, 
        course_code_snapshot: courseSection.course_code_snapshot,
        title_snapshot: courseSection.title_snapshot,
        credit_hours: courseSection.credit_hours,
        capacity: courseSection.capacity, 
        delivery_mode: courseSection.delivery_mode,        
    })
    setLookupId(String(courseSection.id))
    setConfirmDelete(false)
  }

   function handleCourseChange(courseId: number) {
    const course = courses?.find((item) => item.id === courseId)
    setDraft((current) => ({
      ...current,
      course_id: courseId,
      course_code_snapshot: course?.course_code ?? current.course_code_snapshot,
      title_snapshot: course?.title ?? current.title_snapshot,
      credit_hours: course?.default_credit_hours ?? current.credit_hours,
    }))
   }

  async function runCourseAction(action:()=>Promise<void>){
    if (busy) return
     setBusy(true)
     setError('')
     setMessage('Working…')
     try {
       await action()
     } catch (error) {
       setError(courseSectionError(error))
       setMessage('')
     } finally {
       setBusy(false)
     }
   }

   function newCourse(){
    setSelected(null)
    setDraft(emptyCourseSection())
    setConfirmDelete(false)
    setError('')
    setMessage('Enter a new fictional course')
   }

   async function retrieve(id: number){
    await runCourseAction(async() =>{
        setSelected(null)
        setDraft(emptyCourseSection())
        setConfirmDelete(false)
        const course = await getCourseSection(id)
        selectCourse(course)
        setMessage(`Retrieved course section #${id} from the database.`)
    })
   }

   async function handleLookup(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    await retrieve(Number(lookupId))
  }

  async function save(event:SubmitEvent<HTMLFormElement>){
    event.preventDefault()
    await runCourseAction(async() =>{
        let saved:CourseSection
        if(selected){
            saved= await updateCourseSection(selected.id,draft)
        }else{
            saved = await createCourseSection(draft)
        }
        selectCourse(saved)
        onChange?.()
        setMessage(`${selected ? 'Updated' : 'Created'} course section #${saved.id}. Retrieve by ID to read it again.`)
    })
  }

  async function remove(){
    if(!selected) return
    const id = selected.id
    await runCourseAction(async() =>{
        await deleteCourseSection(id)
        onChange?.()
        setSelected(null)
        setDraft(emptyCourseSection())
        setConfirmDelete(false)
        setMessage(`Deleted course section #${id}. Retrieve by ID to verify it no longer exists.`)
    })
  }

  return(
    <section id={id} className="dashboard-card student-records" aria-labelledby={`records-heading`} tabIndex={-1}>
      <div className="records-heading-row">
        <div><h2 id={`records-heading`}>Course Section records</h2><p>Create, retrieve, edit, and delete fictional course sections records.</p></div>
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
        <div><dt>Saved course ID</dt><dd>{selected.course_id}</dd></div>
        <div><dt>Saved academic term ID</dt><dd>{selected.term_id}</dd></div>
        <div><dt>Saved section number</dt><dd>{selected.section_number}</dd></div>
        <div><dt>Saved instructor ID</dt><dd>{selected.instructor_id ? 'Active' : 'Inactive'}</dd></div>
        <div><dt>Saved grading scheme</dt><dd>{selected.grading_scheme_id ? 'Active' : 'Inactive'}</dd></div>
        <div><dt>Saved course code snapshot</dt><dd>{selected.course_code_snapshot ? 'Active' : 'Inactive'}</dd></div>
        <div><dt>Saved title snapshot</dt><dd>{selected.title_snapshot ? 'Active' : 'Inactive'}</dd></div>
        <div><dt>Saved capacity</dt><dd>{selected.capacity ? 'Active' : 'Inactive'}</dd></div>
        <div><dt>Saved delivery mode</dt><dd>{deliveryModes.find((mode) => mode.value === selected.delivery_mode)?.label ?? selected.delivery_mode}</dd></div>

      </dl>}
      <form onSubmit={save}>
        <fieldset disabled={busy}>
          <legend>Student information</legend>
          <div className="records-fields">
            <div><label htmlFor={``}>Course Id</label><select id={``} required value={draft.course_id || ''}
              onChange={(event) => handleCourseChange(Number(event.target.value))}>
              <option value="">Choose a course id</option>{courses?.map((course) => <option key={course.id} value={course.id}>{course.course_code}</option>)}
            </select></div>

            <div><label htmlFor={`-record-major`}>Term ID</label><select id={`record-major`} required value={draft.term_id || ''}
              onChange={(event) => setDraft({ ...draft, term_id: Number(event.target.value) })}>
              <option value="">Choose a major</option>{terms?.map((term) => <option key={term.id} value={term.id}>{term.name}</option>)}
            </select></div>

            <label htmlFor={`record-first`}>Section Number<input id={`record-first`} required maxLength={10} value={draft.section_number}
              onChange={(event) => setDraft({ ...draft, section_number: event.target.value })} /></label>

            <div><label htmlFor={`-record-major`}>Instructor Id</label><select id={`$record-major`} required value={draft.instructor_id || ''}
              onChange={(event) => setDraft({ ...draft, instructor_id: Number(event.target.value) })}>
              <option value="">Choose a major</option>{instructors?.map((faculty) => <option key={faculty.id} value={faculty.id}>{faculty.first_name} {faculty.last_name}</option>)}
            </select></div>

            <div><label htmlFor={`record-major`}>Grading Scheme ID</label><select id={`record-major`} required value={draft.grading_scheme_id || ''}
              onChange={(event) => setDraft({ ...draft, grading_scheme_id: Number(event.target.value) })}>
              <option value="">Choose a major</option>{gradingSchemes?.map((scheme) => <option key={scheme.id} value={scheme.id}>{scheme.code}</option>)}
            </select></div>

            <label htmlFor={`record-first`}>Course Code Snapshot<input id={`record-first`} required maxLength={20} value={draft.course_code_snapshot}
              onChange={(event) => setDraft({ ...draft, course_code_snapshot: event.target.value })} /></label>

            <label htmlFor={`record-first`}>Title Snapshot<input id={`record-first`} required maxLength={160} value={draft.title_snapshot}
              onChange={(event) => setDraft({ ...draft, title_snapshot: event.target.value })} /></label>

            <label htmlFor="record-credit-hours">Credit Hours<input id="record-credit-hours" type="number" min="0.25" max="12" step="0.25" required value={draft.credit_hours || ''}
              onChange={(event) => setDraft({ ...draft, credit_hours: Number(event.target.value) })} /></label>
            
            <label htmlFor="record-capacity">Capacity <input id="record-capacity" type="number" required min="1" step="1" value={draft.capacity || ''}
              onChange={(event) => setDraft({ ...draft, capacity : Number(event.target.value) })} /></label>

            <div><label htmlFor="record-delivery-mode">Delivery Mode</label><select id="record-delivery-mode" required value={draft.delivery_mode}
              onChange={(event) => setDraft({ ...draft, delivery_mode: event.target.value })}>
              <option value="">Choose a delivery mode</option>{deliveryModes.map((mode) => <option key={mode.value} value={mode.value}>{mode.label}</option>)}
            </select></div>

          </div>
          <div className="records-actions">
            <button type="submit">{selected ? 'Save changes' : 'Create course'}</button>
            {selected && <button type="button" onClick={newCourse}>New course</button>}
            {selected && !confirmDelete && <button type="button" className="records-delete" onClick={() => setConfirmDelete(true)}>Delete record</button>}
          </div>
          {confirmDelete && selected && <div className="records-confirm">
            <p>Delete course section #{selected.id}, {selected.course_code_snapshot}: {selected.title_snapshot}? This permanently removes the record.</p>
            <div className="records-actions"><button type="button" className="records-delete" onClick={remove}>Confirm delete</button>
              <button type="button" onClick={() => setConfirmDelete(false)}>Cancel delete</button></div>
          </div>}
        </fieldset>
      </form>
    </section>
  )
}