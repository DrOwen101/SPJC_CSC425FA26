import { createHash, randomBytes } from 'node:crypto'
import express from 'express'
import { pool } from './db.js'

const ABSENCE_LIMIT = 3

class ApiError extends Error {
    constructor(status, apiCode, message) {
        super(message)
        this.status = status
        this.apiCode = apiCode
    }
}

// Sends async errors to the error handler (works in Express 4 and 5).
const handle = (fn) => (request, response, next) =>
    Promise.resolve(fn(request, response, next)).catch(next)

const hashToken = (token) => createHash('sha256').update(token).digest('hex')

function parseId(value) {
    if (!/^[1-9]\d*$/.test(value) || Number(value) > 2147483647) {
        throw new ApiError(400, 'INVALID_ID', 'ID must be a positive whole number.')
    }
    return Number(value)
}

function readText(value, label, max) {
    if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
        throw new ApiError(400, 'INVALID_INPUT', `${label} must contain 1–${max} characters.`)
    }
    return value.trim()
}

function readEmail(value) {
    const email = typeof value === 'string' ? value.trim().toLowerCase() : ''
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new ApiError(400, 'INVALID_INPUT', 'Provide a valid email address.')
    }
    return email
}

const requireAdmin = handle(async (request, _response, next) => {
    const header = request.get('authorization') ?? ''
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
    if (token) {
        const tokenHash = hashToken(token)
        const { rows } = await pool.query(
            `SELECT a.id, a.first_name AS "firstName", a.last_name AS "lastName", a.email
       FROM student_dashboard.admin_sessions s
       JOIN student_dashboard.admins a ON a.id = s.admin_id
       WHERE s.token_hash = $1 AND s.expires_at > now() AND a.is_active`,
            [tokenHash],
        )
        if (rows[0]) {
            request.admin = rows[0]
            request.tokenHash = tokenHash
            return next()
        }
        const faculty = await pool.query(
            'SELECT 1 FROM student_dashboard.faculty_sessions WHERE token_hash = $1 AND expires_at > now()',
            [tokenHash],
        )
        if (faculty.rows[0]) {
            throw new ApiError(403, 'FORBIDDEN', 'Faculty accounts cannot use administrator features.')
        }
    }
    throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in as an administrator to continue.')
})

export const adminRouter = express.Router()
adminRouter.use(express.json({ limit: '16kb' }))

// Sign in
adminRouter.post('/login', handle(async (request, response) => {
    const { email, passcode } = request.body ?? {}
    if (typeof email !== 'string' || typeof passcode !== 'string' || !email.trim() || !passcode) {
        throw new ApiError(400, 'INVALID_INPUT', 'Enter your email and passcode.')
    }
    const { rows } = await pool.query(
        `SELECT id, first_name AS "firstName", last_name AS "lastName", email
     FROM student_dashboard.admins
     WHERE email = $1 AND is_active AND password_hash = crypt($2, password_hash)`,
        [email.trim().toLowerCase(), passcode],
    )
    if (!rows[0]) throw new ApiError(401, 'INVALID_LOGIN', 'Email or passcode is incorrect.')

    const token = randomBytes(32).toString('hex')
    await pool.query('DELETE FROM student_dashboard.admin_sessions WHERE expires_at < now()')
    await pool.query(
        `INSERT INTO student_dashboard.admin_sessions (token_hash, admin_id, expires_at)
     VALUES ($1, $2, now() + interval '8 hours')`,
        [hashToken(token), rows[0].id],
    )
    response.json({ token, admin: rows[0] })
}))

adminRouter.post('/logout', requireAdmin, handle(async (request, response) => {
    await pool.query('DELETE FROM student_dashboard.admin_sessions WHERE token_hash = $1', [request.tokenHash])
    response.status(204).end()
}))

// New feature 1: faculty account management 
// The response never includes password_hash.
adminRouter.get('/faculty', requireAdmin, handle(async (_request, response) => {
    const { rows } = await pool.query(
        `SELECT f.id, f.first_name AS "firstName", f.last_name AS "lastName", f.email,
            f.is_active AS "isActive",
            (SELECT count(*)::int FROM student_dashboard.course_sections cs
              WHERE cs.faculty_id = f.id) AS "sectionCount"
     FROM student_dashboard.faculty f
     ORDER BY f.last_name, f.first_name`,
    )
    response.json({ faculty: rows })
}))

adminRouter.post('/faculty', requireAdmin, handle(async (request, response) => {
    const body = request.body ?? {}
    const firstName = readText(body.firstName, 'First name', 60)
    const lastName = readText(body.lastName, 'Last name', 60)
    const email = readEmail(body.email)
    if (typeof body.passcode !== 'string' || body.passcode.length < 8 || body.passcode.length > 72) {
        throw new ApiError(400, 'INVALID_INPUT', 'Passcode must contain 8–72 characters.')
    }
    // The passcode is hashed inside PostgreSQL and never stored as plain text.
    const { rows } = await pool.query(
        `INSERT INTO student_dashboard.faculty (first_name, last_name, email, password_hash)
     VALUES ($1, $2, $3, crypt($4, gen_salt('bf')))
     RETURNING id, first_name AS "firstName", last_name AS "lastName", email, is_active AS "isActive"`,
        [firstName, lastName, email, body.passcode],
    )
    response.status(201).json({ faculty: { ...rows[0], sectionCount: 0 } })
}))

adminRouter.put('/faculty/:id/active', requireAdmin, handle(async (request, response) => {
    const id = parseId(request.params.id)
    const isActive = request.body?.isActive
    if (typeof isActive !== 'boolean') {
        throw new ApiError(400, 'INVALID_INPUT', 'isActive must be true or false.')
    }
    const { rows } = await pool.query(
        `UPDATE student_dashboard.faculty SET is_active = $1 WHERE id = $2
     RETURNING id, email, is_active AS "isActive"`,
        [isActive, id],
    )
    if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Faculty member not found.')
    if (!isActive) {
        await pool.query('DELETE FROM student_dashboard.faculty_sessions WHERE faculty_id = $1', [id])
    }
    response.json({ faculty: rows[0] })
}))

// New feature 2: section management 
adminRouter.get('/courses', requireAdmin, handle(async (_request, response) => {
    const { rows } = await pool.query(
        'SELECT id, code, title, credit_hours AS "creditHours" FROM student_dashboard.courses ORDER BY code',
    )
    response.json({ courses: rows })
}))

adminRouter.get('/sections', requireAdmin, handle(async (_request, response) => {
    const { rows } = await pool.query(
        `SELECT cs.id, c.code AS "courseCode", c.title AS "courseTitle", cs.term,
            cs.section_number AS "sectionNumber", cs.faculty_id AS "facultyId",
            f.first_name || ' ' || f.last_name AS "instructorName",
            (SELECT count(*)::int FROM student_dashboard.enrollments e
              WHERE e.section_id = cs.id) AS "enrolledCount"
     FROM student_dashboard.course_sections cs
     JOIN student_dashboard.courses c ON c.id = cs.course_id
     JOIN student_dashboard.faculty f ON f.id = cs.faculty_id
     ORDER BY cs.term DESC, c.code, cs.section_number`,
    )
    response.json({ sections: rows })
}))

adminRouter.post('/sections', requireAdmin, handle(async (request, response) => {
    const body = request.body ?? {}
    if (!Number.isInteger(body.courseId) || body.courseId < 1 ||
        !Number.isInteger(body.facultyId) || body.facultyId < 1) {
        throw new ApiError(400, 'INVALID_INPUT', 'Choose a course and an instructor.')
    }
    const term = readText(body.term, 'Term', 30)
    const sectionNumber = readText(body.sectionNumber, 'Section number', 10)
    // The instructor must exist AND be active, or no row is inserted.
    const { rows } = await pool.query(
        `INSERT INTO student_dashboard.course_sections (course_id, term, section_number, faculty_id)
     SELECT $1::int, $2::varchar, $3::varchar, f.id
     FROM student_dashboard.faculty f
     WHERE f.id = $4::int AND f.is_active
     RETURNING id`,
        [body.courseId, term, sectionNumber, body.facultyId],
    )
    if (!rows[0]) throw new ApiError(400, 'INVALID_INSTRUCTOR', 'Choose an active instructor.')
    response.status(201).json({ section: rows[0] })
}))

adminRouter.put('/sections/:sectionId/instructor', requireAdmin, handle(async (request, response) => {
    const sectionId = parseId(request.params.sectionId)
    const facultyId = request.body?.facultyId
    if (!Number.isInteger(facultyId) || facultyId < 1) {
        throw new ApiError(400, 'INVALID_INPUT', 'Choose an instructor.')
    }
    const exists = await pool.query('SELECT 1 FROM student_dashboard.course_sections WHERE id = $1', [sectionId])
    if (!exists.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Section not found.')
    const result = await pool.query(
        `UPDATE student_dashboard.course_sections cs
     SET faculty_id = f.id
     FROM student_dashboard.faculty f
     WHERE cs.id = $1 AND f.id = $2 AND f.is_active`,
        [sectionId, facultyId],
    )
    if (result.rowCount === 0) throw new ApiError(400, 'INVALID_INSTRUCTOR', 'Choose an active instructor.')
    response.json({ sectionId, facultyId })
}))

// Repurposed 1: attendance concerns across ALL sections 
adminRouter.get('/attendance-concerns', requireAdmin, handle(async (_request, response) => {
    const { rows } = await pool.query(
        `SELECT s.id AS "studentId", s.first_name AS "firstName", s.last_name AS "lastName",
            c.code AS "courseCode", cs.section_number AS "sectionNumber", cs.term,
            f.first_name || ' ' || f.last_name AS "instructorName",
            count(*)::int AS absences
     FROM student_dashboard.attendance_records a
     JOIN student_dashboard.enrollments e ON e.id = a.enrollment_id
     JOIN student_dashboard.students s ON s.id = e.student_id
     JOIN student_dashboard.course_sections cs ON cs.id = e.section_id
     JOIN student_dashboard.courses c ON c.id = cs.course_id
     JOIN student_dashboard.faculty f ON f.id = cs.faculty_id
     WHERE a.status = 'absent'
     GROUP BY s.id, cs.id, c.id, f.id
     HAVING count(*) >= $1
     ORDER BY absences DESC, s.last_name`,
        [ABSENCE_LIMIT],
    )
    response.json({ concerns: rows })
}))

// Repurposed 2: student success indicators across ALL sections 
adminRouter.get('/success-report', requireAdmin, handle(async (_request, response) => {
    const { rows } = await pool.query(
        `SELECT cs.id AS "sectionId", c.code AS "courseCode", cs.term,
            cs.section_number AS "sectionNumber",
            f.first_name || ' ' || f.last_name AS "instructorName",
            count(e.id)::int AS enrolled,
            count(e.final_grade)::int AS graded,
            round(avg(CASE e.final_grade WHEN 'A' THEN 4 WHEN 'B' THEN 3 WHEN 'C' THEN 2
                                         WHEN 'D' THEN 1 WHEN 'F' THEN 0 END), 2)::float8 AS "classGpa",
            (count(*) FILTER (WHERE e.final_grade IN ('D', 'F')))::int AS "lowGrades"
     FROM student_dashboard.course_sections cs
     JOIN student_dashboard.courses c ON c.id = cs.course_id
     JOIN student_dashboard.faculty f ON f.id = cs.faculty_id
     LEFT JOIN student_dashboard.enrollments e ON e.section_id = cs.id
     GROUP BY cs.id, c.id, f.id
     ORDER BY cs.term DESC, c.code, cs.section_number`,
    )
    response.json({ report: rows })
}))

//  Error handler: clear JSON, never SQL or secrets 
adminRouter.use((error, _request, response, _next) => {
    if (error instanceof ApiError) {
        return response.status(error.status).json({ error: error.apiCode, message: error.message })
    }
    if (error.type === 'entity.parse.failed') {
        return response.status(400).json({ error: 'INVALID_JSON', message: 'Provide valid JSON.' })
    }
    if (error.type === 'entity.too.large') {
        return response.status(413).json({ error: 'BODY_TOO_LARGE', message: 'Request body exceeds 16 KB.' })
    }
    if (error.code === '23505') {
        const message = String(error.constraint).includes('email')
            ? 'A faculty member with that email already exists.'
            : 'That section already exists for this term.'
        return response.status(409).json({ error: 'DUPLICATE', message })
    }
    if (error.code === '23503') {
        return response.status(400).json({ error: 'INVALID_INPUT', message: 'Choose an existing course.' })
    }
    if (typeof error.code === 'string' && (error.code.startsWith('22') || error.code === '23514')) {
        return response.status(400).json({ error: 'INVALID_INPUT', message: 'A value is not valid.' })
    }
    console.error('Admin request failed:', error.code || error.name)
    response.status(503).json({
        error: 'DATABASE_UNAVAILABLE',
        message: 'Admin records are unavailable. Check PostgreSQL and run database setup.',
    })
})