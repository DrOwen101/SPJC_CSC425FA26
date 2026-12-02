import { useEffect, useId, useState, type FormEvent } from 'react'
import {
    adminError, assignInstructor, createSection, listAdminSections, listCourses, listFaculty,
    type AdminSection, type Course, type FacultyAccount,
} from './adminApi'

type Props = { refreshKey: number; onChanged: () => void }

export default function SectionManagement({ refreshKey, onChanged }: Props) {
    const labelId = useId()
    const [sections, setSections] = useState<AdminSection[]>([])
    const [courses, setCourses] = useState<Course[]>([])
    const [faculty, setFaculty] = useState<FacultyAccount[]>([])
    const [courseId, setCourseId] = useState('')
    const [term, setTerm] = useState('Fall 2026')
    const [sectionNumber, setSectionNumber] = useState('02')
    const [facultyId, setFacultyId] = useState('')
    const [pick, setPick] = useState<Record<number, string>>({})
    const [busy, setBusy] = useState(false)
    const [message, setMessage] = useState('')
    const [error, setError] = useState('')

    useEffect(() => {
        setError('')
        let active = true
        Promise.all([listAdminSections(), listCourses(), listFaculty()])
            .then(([sectionRows, courseRows, facultyRows]) => {
                if (!active) return
                setSections(sectionRows)
                setCourses(courseRows)
                setFaculty(facultyRows)
            })
            .catch((requestError) => { if (active) setError(adminError(requestError)) })
        return () => { active = false }
    }, [refreshKey])

    const activeFaculty = faculty.filter((member) => member.isActive)

    async function run(action: () => Promise<string>) {
        setBusy(true)
        setError('')
        setMessage('')
        try {
            setMessage(await action())
            onChanged()
        } catch (requestError) {
            setError(adminError(requestError))
        } finally {
            setBusy(false)
        }
    }

    function handleCreate(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        void run(async () => {
            await createSection({ courseId: Number(courseId), term, sectionNumber, facultyId: Number(facultyId) })
            const code = courses.find((course) => course.id === Number(courseId))?.code
            return `Created section ${code}-${sectionNumber.trim()} for ${term.trim()}.`
        })
    }

    function handleAssign(section: AdminSection) {
        const newId = Number(pick[section.id])
        void run(async () => {
            await assignInstructor(section.id, newId)
            const member = faculty.find((entry) => entry.id === newId)
            return `Assigned ${member?.firstName} ${member?.lastName} to ${section.courseCode}-${section.sectionNumber}.`
        })
    }

    return (
        <section id="course-management" className="dashboard-card faculty-card" aria-labelledby={`${labelId}-heading`} tabIndex={-1}>
            <h2 id={`${labelId}-heading`}>Section management</h2>
            <p>Create sections and assign instructors. The assigned instructor is the only faculty member who can open that section.</p>

            <form onSubmit={handleCreate}>
                <div className="faculty-form-row">
                    <div>
                        <label htmlFor={`${labelId}-course`}>Course</label>
                        <select id={`${labelId}-course`} required value={courseId}
                            onChange={(event) => setCourseId(event.target.value)}>
                            <option value="">Choose a course</option>
                            {courses.map((course) => (
                                <option key={course.id} value={course.id}>{course.code} {course.title}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label htmlFor={`${labelId}-term`}>Term</label>
                        <input id={`${labelId}-term`} required maxLength={30} value={term}
                            onChange={(event) => setTerm(event.target.value)} />
                    </div>
                    <div>
                        <label htmlFor={`${labelId}-number`}>Section</label>
                        <input id={`${labelId}-number`} required maxLength={10} value={sectionNumber}
                            onChange={(event) => setSectionNumber(event.target.value)} />
                    </div>
                    <div>
                        <label htmlFor={`${labelId}-instructor`}>Instructor</label>
                        <select id={`${labelId}-instructor`} required value={facultyId}
                            onChange={(event) => setFacultyId(event.target.value)}>
                            <option value="">Choose an instructor</option>
                            {activeFaculty.map((member) => (
                                <option key={member.id} value={member.id}>{member.firstName} {member.lastName}</option>
                            ))}
                        </select>
                    </div>
                    <button type="submit" disabled={busy}>Create section</button>
                </div>
            </form>

            <p role="status">{message}</p>
            {error && <p role="alert" className="field-error">{error}</p>}

            <div className="faculty-table-scroll">
                <table>
                    <caption>{sections.length} sections</caption>
                    <thead>
                        <tr>
                            <th scope="col">Course</th><th scope="col">Term</th><th scope="col">Section</th>
                            <th scope="col">Enrolled</th><th scope="col">Instructor</th><th scope="col">Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {sections.map((section) => {
                            const chosen = pick[section.id] ?? String(section.facultyId)
                            return (
                                <tr key={section.id}>
                                    <th scope="row">{section.courseCode}</th>
                                    <td>{section.term}</td>
                                    <td>{section.sectionNumber}</td>
                                    <td>{section.enrolledCount}</td>
                                    <td>
                                        <select aria-label={`Instructor for ${section.courseCode}-${section.sectionNumber}`}
                                            value={chosen}
                                            onChange={(event) => setPick({ ...pick, [section.id]: event.target.value })}>
                                            {faculty
                                                .filter((member) => member.isActive || member.id === section.facultyId)
                                                .map((member) => (
                                                    <option key={member.id} value={member.id}>{member.firstName} {member.lastName}</option>
                                                ))}
                                        </select>
                                    </td>
                                    <td>
                                        <button type="button" disabled={busy || chosen === String(section.facultyId)}
                                            onClick={() => handleAssign(section)}>Assign</button>
                                    </td>
                                </tr>
                            )
                        })}
                    </tbody>
                </table>
            </div>
        </section>
    )
}