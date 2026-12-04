import 'dotenv/config'
import { readFileSync } from 'node:fs'
import { timingSafeEqual } from 'node:crypto'
import cors from 'cors'
import express from 'express'
import { pool, checkDatabase } from './db.js' // 👈 Added checkDatabase here

export const app = express()

// Global Middleware (Applies CORS & JSON parsing to ALL routes)
app.use(cors())
app.use(express.json())

function requireAdmin(request, response, next) {
  const expectedKey = process.env.ADMIN_API_KEY
  const providedKey = request.get('x-admin-key')

  if (!expectedKey) {
    return response.status(503).json({
      error: 'ADMIN_AUTH_NOT_CONFIGURED',
      message: 'Administrator API access is not configured on this server.',
    })
  }

  const expected = Buffer.from(expectedKey)
  const provided = Buffer.from(providedKey ?? '')
  if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) {
    return response.status(403).json({
      error: 'FORBIDDEN',
      message: 'A valid administrator key is required.',
    })
  }

  next()
}

async function ensureAdminAccountsTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS admin_user_accounts (
      account_id SERIAL PRIMARY KEY,
      display_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL CHECK (role IN ('student', 'faculty', 'admin')),
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)
}

app.get('/api/admin/accounts', requireAdmin, async (_request, response) => {
  try {
    await ensureAdminAccountsTable()
    const result = await pool.query(
      `SELECT account_id AS "accountId", display_name AS "displayName", email, role, status,
              created_at AS "createdAt"
       FROM admin_user_accounts ORDER BY display_name, account_id`
    )
    response.json(result.rows)
  } catch (error) {
    console.error('Failed to load administrator account directory:', error.message)
    response.status(500).json({ message: 'Failed to load account directory.' })
  }
})

app.post('/api/admin/accounts', requireAdmin, async (request, response) => {
  const { displayName, email, role } = request.body ?? {}
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : ''
  if (
    typeof displayName !== 'string' || !displayName.trim() || displayName.trim().length > 120 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
    !['student', 'faculty', 'admin'].includes(role)
  ) {
    return response.status(400).json({
      message: 'Provide a name, valid email address, and student, faculty, or admin role.',
    })
  }

  try {
    await ensureAdminAccountsTable()
    const result = await pool.query(
      `INSERT INTO admin_user_accounts (display_name, email, role)
       VALUES ($1, $2, $3)
       RETURNING account_id AS "accountId", display_name AS "displayName", email, role, status,
                 created_at AS "createdAt"`,
      [displayName.trim(), normalizedEmail, role]
    )
    response.status(201).json(result.rows[0])
  } catch (error) {
    if (error.code === '23505') {
      return response.status(409).json({ message: 'An account with that email already exists.' })
    }
    console.error('Failed to create administrator account:', error.message)
    response.status(500).json({ message: 'Failed to create account.' })
  }
})

app.patch('/api/admin/accounts/:accountId', requireAdmin, async (request, response) => {
  const accountId = Number(request.params.accountId)
  const { role, status } = request.body ?? {}
  if (
    !Number.isInteger(accountId) || accountId < 1 ||
    !['student', 'faculty', 'admin'].includes(role) ||
    !['active', 'suspended'].includes(status)
  ) {
    return response.status(400).json({ message: 'Provide a valid account ID, role, and status.' })
  }

  try {
    await ensureAdminAccountsTable()
    const result = await pool.query(
      `UPDATE admin_user_accounts SET role = $1, status = $2
       WHERE account_id = $3
       RETURNING account_id AS "accountId", display_name AS "displayName", email, role, status,
                 created_at AS "createdAt"`,
      [role, status, accountId]
    )
    if (result.rowCount === 0) {
      return response.status(404).json({ message: 'Account not found.' })
    }
    response.json(result.rows[0])
  } catch (error) {
    console.error('Failed to update administrator account:', error.message)
    response.status(500).json({ message: 'Failed to update account.' })
  }
})

app.get('/api/admin/reports/enrollments', requireAdmin, async (_request, response) => {
  try {
    const result = await pool.query(
      `SELECT status, COUNT(*)::int AS count FROM enrollment GROUP BY status ORDER BY status`
    )
    response.json({
      total: result.rows.reduce((total, row) => total + row.count, 0),
      byStatus: result.rows,
    })
  } catch (error) {
    console.error('Failed to load administrator enrollment report:', error.message)
    response.status(500).json({ message: 'Failed to load enrollment report.' })
  }
})

app.get('/api/admin/enrollments', requireAdmin, async (_request, response) => {
  try {
    const result = await pool.query(
      `SELECT student_id AS "studentId", class_id AS "classId", status
       FROM enrollment ORDER BY student_id ASC, class_id ASC`
    )
    response.json(result.rows)
  } catch (error) {
    console.error('Failed to load administrator enrollment records:', error.message)
    response.status(500).json({ message: 'Failed to retrieve enrollment records.' })
  }
})

app.post('/api/admin/enrollments', requireAdmin, async (request, response) => {
  const { studentId, classId, status = 'enrolled' } = request.body ?? {}
  const validStatuses = ['enrolled', 'incomplete', 'completed', 'dropped']
  if (!studentId || !classId || !validStatuses.includes(status)) {
    return response.status(400).json({ message: 'Provide studentId, classId, and a valid status.' })
  }

  try {
    const result = await pool.query(
      `INSERT INTO enrollment (student_id, class_id, status)
       VALUES ($1, $2, $3)
       RETURNING student_id AS "studentId", class_id AS "classId", status`,
      [studentId, classId, status]
    )
    response.status(201).json(result.rows[0])
  } catch (error) {
    if (error.code === '23505') {
      return response.status(409).json({ message: 'Student is already enrolled in this class.' })
    }
    if (error.code === '23503') {
      return response.status(404).json({ message: 'Student ID or Class ID does not exist.' })
    }
    console.error('Failed to add administrator enrollment:', error.message)
    response.status(500).json({ message: 'Failed to add enrollment record.' })
  }
})

app.patch('/api/admin/enrollments', requireAdmin, async (request, response) => {
  const { studentId, classId, status } = request.body ?? {}
  const validStatuses = ['enrolled', 'incomplete', 'completed', 'dropped']
  if (!studentId || !classId || !validStatuses.includes(status)) {
    return response.status(400).json({ message: 'Provide studentId, classId, and a valid status.' })
  }

  try {
    const result = await pool.query(
      `UPDATE enrollment SET status = $1 WHERE student_id = $2 AND class_id = $3
       RETURNING student_id AS "studentId", class_id AS "classId", status`,
      [status, studentId, classId]
    )
    if (result.rowCount === 0) {
      return response.status(404).json({ message: 'Enrollment record not found.' })
    }
    response.json(result.rows[0])
  } catch (error) {
    console.error('Failed to update administrator enrollment:', error.message)
    response.status(500).json({ message: 'Failed to update enrollment status.' })
  }
})

app.delete('/api/admin/enrollments', requireAdmin, async (request, response) => {
  const { studentId, classId } = request.body ?? {}
  if (!studentId || !classId) {
    return response.status(400).json({ message: 'Both studentId and classId are required.' })
  }

  try {
    const result = await pool.query(
      `DELETE FROM enrollment WHERE student_id = $1 AND class_id = $2
       RETURNING student_id AS "studentId"`,
      [studentId, classId]
    )
    if (result.rowCount === 0) {
      return response.status(404).json({ message: 'Enrollment record not found.' })
    }
    response.json({ message: 'Enrollment deleted successfully.' })
  } catch (error) {
    console.error('Failed to remove administrator enrollment:', error.message)
    response.status(500).json({ message: 'Failed to delete enrollment record.' })
  }
})

app.get('/api/admin/grades', requireAdmin, async (_request, response) => {
  try {
    const result = await pool.query(
      `SELECT grade_id AS "gradeId", student_id AS "studentId", class_id AS "classId",
              letter_grade AS "letterGrade", feedback
       FROM faculty_grades ORDER BY submitted_at DESC`
    )
    response.json(result.rows)
  } catch (error) {
    console.error('Failed to load administrator grade audit:', error.message)
    response.status(500).json({ message: 'Failed to load grade audit.' })
  }
})

app.get('/api/admin/schedule', requireAdmin, async (_request, response) => {
  try {
    const result = await pool.query(
      `SELECT schedule_id AS "scheduleId", course_code AS "courseCode", entry_type AS "entryType",
              day_time AS "dayTime", location FROM teaching_schedule ORDER BY schedule_id ASC`
    )
    response.json(result.rows)
  } catch (error) {
    console.error('Failed to load administrator course schedule:', error.message)
    response.status(500).json({ message: 'Failed to load course schedule.' })
  }
})

app.post('/api/admin/schedule', requireAdmin, async (request, response) => {
  const { courseCode, entryType, dayTime, location } = request.body ?? {}
  if (
    typeof courseCode !== 'string' || !courseCode.trim() ||
    !['Lecture', 'Office Hours'].includes(entryType) ||
    typeof dayTime !== 'string' || !dayTime.trim() ||
    typeof location !== 'string' || !location.trim()
  ) {
    return response.status(400).json({ message: 'Provide course, entry type, day/time, and location.' })
  }

  try {
    const result = await pool.query(
      `INSERT INTO teaching_schedule (course_code, entry_type, day_time, location)
       VALUES ($1, $2, $3, $4)
       RETURNING schedule_id AS "scheduleId", course_code AS "courseCode", entry_type AS "entryType",
                 day_time AS "dayTime", location`,
      [courseCode.trim(), entryType, dayTime.trim(), location.trim()]
    )
    response.status(201).json(result.rows[0])
  } catch (error) {
    console.error('Failed to add administrator course schedule entry:', error.message)
    response.status(500).json({ message: 'Failed to add schedule entry.' })
  }
})

app.delete('/api/admin/schedule/:scheduleId', requireAdmin, async (request, response) => {
  const scheduleId = Number(request.params.scheduleId)
  if (!Number.isInteger(scheduleId) || scheduleId < 1) {
    return response.status(400).json({ message: 'Provide a valid schedule ID.' })
  }

  try {
    const result = await pool.query(
      'DELETE FROM teaching_schedule WHERE schedule_id = $1 RETURNING schedule_id',
      [scheduleId]
    )
    if (result.rowCount === 0) {
      return response.status(404).json({ message: 'Schedule entry not found.' })
    }
    response.json({ message: 'Schedule entry removed.' })
  } catch (error) {
    console.error('Failed to remove administrator course schedule entry:', error.message)
    response.status(500).json({ message: 'Failed to remove schedule entry.' })
  }
})

// Hard-coded data for the Student Lookup exercise. These are fictional people.
// Students can edit this array to test their frontend without a database,
// SQL queries, credentials, or a .env file. Keep student IDs as strings.
const mockStudents = [
  {
    studentID: '1001',
    firstName: 'Avery',
    lastName: 'Morgan',
    major: 'Computer Science',
  },
  {
    studentID: '1002',
    firstName: 'Jordan',
    lastName: 'Bennett',
    major: 'Information Systems',
  },
  {
    studentID: '1003',
    firstName: 'Taylor',
    lastName: 'Reed',
    major: 'Business Administration',
  },
  {
    studentID: '1004',
    firstName: 'Cameron',
    lastName: 'Brooks',
    major: 'Mathematics',
  },
  {
    studentID: '1005',
    firstName: 'Riley',
    lastName: 'Parker',
    major: 'Computer Science',
  },
]

// The earlier transcript exercise keeps its course/grade fixtures in JSON.
// It also works without a database. /api/students uses only the array above.
const { students: transcripts } = JSON.parse(
  readFileSync(new URL('./data/transcripts.json', import.meta.url), 'utf8')
)

// Router for mock teaching endpoints
const teachingApi = express.Router()

teachingApi.get('/status', (_request, response) => {
  response.json({ status: 'ok', service: 'Mock transcript API', studentCount: mockStudents.length })
})

teachingApi.get('/students', (_request, response) => {
  response.json({ students: mockStudents })
})

// Support both a path parameter and a query parameter for classroom examples.
function getTranscript(request, response) {
  const studentID = request.params.studentID ?? request.query.studentID

  if (typeof studentID !== 'string' || !/^\d{4}$/.test(studentID)) {
    return response.status(400).json({
      error: 'INVALID_STUDENT_ID',
      message: 'Provide a four-digit studentID, for example /api/transcripts/1001.',
    })
  }

  const student = transcripts.find((student) => student.studentID === studentID)
  if (!student) {
    return response.status(404).json({
      error: 'STUDENT_NOT_FOUND',
      message: `No mock student was found with studentID ${studentID}.`,
    })
  }

  return response.json(student)
}

teachingApi.get('/transcripts', getTranscript)
teachingApi.get('/transcripts/:studentID', getTranscript)

// Attach mock router under /api
app.use('/api', teachingApi)

// Base API Info Route
app.get('/', (_request, response) => {
  response.json({
    message: 'CSC 425 API',
    description: 'Fictional student transcripts for frontend practice. No API key required.',
    endpoints: {
      students: '/api/students',
      transcript: '/api/transcripts/1001',
      transcriptQuery: '/api/transcripts?studentID=1001',
      status: '/api/status',
      databaseHealth: '/api/health',
      enrollments: '/api/enrollments',
    },
  })
})

// Database Health Check Endpoint
app.get('/api/health', async (_request, response) => {
  try {
    const database = await checkDatabase()
    
    if (database.status === 'connected') {
      response.json({ status: 'ok', database: 'connected', timestamp: database.dbTime })
    } else {
      response.status(503).json({ status: 'error', database: 'disconnected', message: database.message })
    }
  } catch (error) {
    console.error('Database health check failed:', error.message)
    response.status(503).json({ status: 'error', database: 'disconnected', message: error.message })
  }
})
