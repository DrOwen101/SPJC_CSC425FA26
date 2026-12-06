import { useEffect, useState } from 'react'
import {listStudentRecords, studentRecordsError, type StudentRecord} from './studentRecordsApi.ts'
import {listFaculty, type Faculty} from './facultyAPI'
import {listCourseSections, type CourseSection} from './courseSectionsAPI'
import {listCourses, type Course} from './courseAPI'

function Report(){
    const[students,setStudents] = useState<StudentRecord[]>([])
    const[faculty,setFaculty] = useState<Faculty[]>([])
    const[courses,setCourses] = useState<Course[]>([])
    const[courseSections,setCourseSections] = useState<CourseSection[]>([])
    const [busy, setBusy] = useState(true)
    const [error, setError] = useState('')
    const [message, setMessage] = useState('Loading student records…')
    const [activeStudents,setActiveStudents]=useState(0)
    const [activeFaculty,setActiveFaculty]=useState(0)
    useEffect(()=>{
        const controller = new AbortController()
        setBusy(true)
        setError('')
        setMessage('Loading records…')
            async function loadReport() {
              try {
                    // These independent requests can run together. Promise.all waits for both.
                    const [student, faculty, course,courseSection] = await Promise.all([
                    listStudentRecords(controller.signal),
                    listFaculty(controller.signal),
                    listCourses(controller.signal),
                    listCourseSections(controller.signal)
                    ])
                    if (controller.signal.aborted) return
                    setStudents(student)
                    setFaculty(faculty)
                    setCourses(course)
                    setCourseSections(courseSection)
                    setActiveStudents(student.filter((student) => student.isActive).length)
                    setActiveFaculty(faculty.filter((faculty) => faculty.is_active).length)
                    setMessage('Retrieved report from database.')
                }catch(error){
                    if (controller.signal.aborted) return
            
                    setError(studentRecordsError(error))
                    setMessage('')
                }finally{
                    if (!controller.signal.aborted) {
                    setBusy(false)
                    }
                }
            }
    void loadReport()
    return () => controller.abort()
    },[])

    
    return(
        <section className='dashboard-card all-students-courses'>
            <h2>Reports</h2>
            <p role="status" aria-live="polite">{message}</p>
                {error && <p role="alert" className="field-error">{error}</p>}
                        <div className="report-table-scroll" role="region" aria-label="Database report totals" tabIndex={0} aria-busy={busy}>
                            <table className="records-table report-table">
                                <caption>Database totals</caption>
                                <thead>
                                    <tr><th scope="col">Record type</th><th scope="col">Amount</th></tr>
                                </thead>
                                <tbody>
                                    <tr><th scope="row">Students</th><td>{students.length}</td></tr>
                                    <tr><th scope="row">Active students</th><td>{activeStudents}</td></tr>
                                    <tr><th scope="row">Faculty</th><td>{faculty.length}</td></tr>
                                    <tr><th scope="row">Active faculty</th><td>{activeFaculty}</td></tr>
                                    <tr><th scope="row">Courses in catalog</th><td>{courses.length}</td></tr>
                                    <tr><th scope="row">Course sections</th><td>{courseSections.length}</td></tr>
                                </tbody>
                            </table>
                        </div>
        </section>
    )
}
export default Report