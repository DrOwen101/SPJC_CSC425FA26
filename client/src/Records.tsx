import { useState } from 'react'
import FacultyRecords from './FacultyRecords'
import StudentRecords from './StudentRecords'

export default function Records() {
  const [type, setType] = useState<'student' | 'faculty'>('student')

  return (
    <section className="dashboard-card">
      <div className="records-actions" aria-label="Choose record type">
        <h2>User Management</h2>
        <p>
          Select what type of user you would like to manage.
        </p>
        <button className="calculate-button" type="button" aria-pressed={type === 'student'} onClick={() => setType('student')}>
          Students
        </button>
        <button className="calculate-button" type="button" aria-pressed={type === 'faculty'} onClick={() => setType('faculty')}>
          Faculty
        </button>
      </div>
      <br/>

      {type === 'student' ? <StudentRecords /> : <FacultyRecords />}
    </section>
  )
}