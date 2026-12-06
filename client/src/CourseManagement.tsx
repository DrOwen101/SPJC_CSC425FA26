import { useState } from 'react'
import Courses from './Courses'
import CourseSections from './CourseSections'

function CourseManagment(){
 const [type, setType] = useState<'courses' | 'courseSections'>('courses')
 
   return (
     <section className="dashboard-card">
       <div className="records-actions" aria-label="Choose record type">
         <h2>Course Management</h2>
         <p>
           Select either course or course sections to edit course information.
         </p>
         <p>Courses will edit the course catalog. Course sections will edit current sections of a course.</p>
         <button className="calculate-button" type="button" aria-pressed={type === 'courses'} onClick={() => setType('courses')}>
           Courses
         </button>
         <button className="calculate-button" type="button" aria-pressed={type === 'courseSections'} onClick={() => setType('courseSections')}>
           Course Sections
         </button>
       </div>
       <br/>
 
       {type === 'courses' ? <Courses /> : <CourseSections />}
     </section>
   )   
}
export default CourseManagment
