import 'dotenv/config'
import { readFileSync } from 'node:fs'
import cors from 'cors'
import express from 'express'
import { checkDatabase } from './db.js'
import { pool } from './db.js'
import {
  getAllStudents,
  getStudentById,
  createStudent,
  updateStudent,
  deleteStudent,
} from './studentQueries.js'
import {
  getAllAlerts,
  getAlertById,
  createAlert,
  markAlertRead
} from './alertQueries.js'

export const app = express()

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
  {
    studentID: '1006',
    firstName: 'Samuel',
    lastName: 'Hay', 
    major: 'Computer Science',
  },
]

const attendance = [
{ id: 1, studentId: "1001", studentName: "Avery Morgan",
date: "2026-10-20", status: "present" },
{ id: 2, studentId: "1002", studentName: "Jordan Bennett",
date: "2026-10-20", status: "absent" },
{ id: 3, studentId: "1003", studentName: "Taylor Reed",
date: "2026-10-20", status: "late" }
];

app.get("/api/attendance", (req, res) => {
res.status(200).json(attendance);
});

app.get("/api/attendance/:id", (req, res) => {
const attendanceId = Number(req.params.id);
const record = attendance.find((item) => {
return item.id === attendanceId;
});
if (!record) {
  return res.status(404).json({ error: 'ATTENDANCE_RECORD_NOT_FOUND', message: `No attendance record was found with ID ${attendanceId}.` });
}
res.status(200).json(record);
});

// The earlier transcript exercise keeps its course/grade fixtures in JSON.
// It also works without a database. /api/students uses only the array above.
const { students: transcripts } = JSON.parse(readFileSync(new URL('./data/transcripts.json', import.meta.url), 'utf8'))
const transcriptCourseCount = new Set(
  transcripts.flatMap((student) =>
    student.semesters.flatMap((semester) =>
      semester.courses.map((course) => course.courseCode)
    )
  )
).size

// Only the fictional API allows requests from any frontend origin.
const teachingApi = express.Router()
teachingApi.use(['/status', '/students', '/transcripts'], cors({ methods: ['GET', 'HEAD', 'OPTIONS'] }))

teachingApi.get('/status', (_request, response) => {
  response.json({ status: 'ok', service: 'Mock transcript API', studentCount: mockStudents.length })
})

teachingApi.get('/students', (_request, response) => {
  // Express converts the JavaScript object to JSON for the React frontend.
  // StudentLookup selects the matching full name from this returned array.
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

// These handlers finish before the original starter API's CORS middleware.
app.use('/api', teachingApi)

app.use(cors({ origin: 'http://localhost:5173' }))
app.use(express.json())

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
    },
  })
})

// Query all students from the database and return them as JSON.
app.get('/api/database/students', async (_request, response) => {
  try {
    const students = await getAllStudents()
    response.json({ students })
  } catch (error) {
    console.error('Error fetching students from database:', error.message)
    response.status(500).json({ error: 'DATABASE_ERROR', message: error.message })
  }
})

app.get('/api/database/overview', async (_request, response) => {
  try {
    const result = await pool.query(
      'SELECT COUNT(*)::int AS active_students FROM student_records.students WHERE is_active = TRUE'
    )
    response.json({
      activeStudents: result.rows[0].active_students,
      courses: transcriptCourseCount,
    })
  } catch (error) {
    console.error('Error fetching campus overview:', error.message)
    response.status(500).json({
      error: 'DATABASE_ERROR',
      message: 'Unable to load campus overview.',
    })
  }
})

// Get a specific student by ID from the database.
app.get('/api/database/students/:id', async (request, response) => {
  try {
    const student = await getStudentById(request.params.id)
    if (!student) {
      return response.status(404).json({ error: 'STUDENT_NOT_FOUND', message: `No student found with ID ${request.params.id}` })
    }
    response.json({ student })
  } catch (error) {
    console.error('Error fetching student from database:', error.message)
    response.status(500).json({ error: 'DATABASE_ERROR', message: error.message })
  }
})

// Create a new student in the database.
app.post('/api/database/students', async (request, response) => {
  try {
    const newStudent = await createStudent(request.body)
    response.status(201).json({ student: newStudent })
  } catch (error) {
    console.error('Error creating student in database:', error.message)
    response.status(500).json({ error: 'DATABASE_ERROR', message: error.message })
  }
})

// Update an existing student in the database.
app.put('/api/database/students/:id', async (request, response) => {
  try {
    const updatedStudent = await updateStudent(request.params.id, request.body)
    if (!updatedStudent) {
      return response.status(404).json({ error: 'STUDENT_NOT_FOUND', message: `No student found with ID ${request.params.id}` })
    }
    response.json({ student: updatedStudent })
  } catch (error) {
    console.error('Error updating student in database:', error.message)
    response.status(500).json({ error: 'DATABASE_ERROR', message: error.message })
  }
})

// Delete a student from the database.
app.delete('/api/database/students/:id', async (request, response) => {
  try {
    const deletedStudent = await deleteStudent(request.params.id)
    if (!deletedStudent) {
      return response.status(404).json({ error: 'STUDENT_NOT_FOUND', message: `No student found with ID ${request.params.id}` })
    }
    response.json({ student: deletedStudent })
  } catch (error) {
    console.error('Error deleting student from database:', error.message)
    response.status(500).json({ error: 'DATABASE_ERROR', message: error.message })
  }
})

app.get('/api/health', async (_request, response) => {
  try {
    const database = await checkDatabase()
    response.json({ status: 'ok', database: 'connected', timestamp: database.current_time })
  } catch (error) {
    console.error('Database health check failed:', error.message)
    response.status(503).json({ status: 'error', database: 'disconnected', message: error.message })
  }
})

//get all alerts from database and put them into a json
app.get('/api/database/alerts_db', async (_request, response) => {
  try {
    const alerts = await getAllAlerts()
    response.json({ alerts })
  } catch (error) {
    console.error('Error fetching students from database:', error.message)
    response.status(500).json({ error: 'DATABASE_ERROR', message: error.message })
  }
})

app.post('/api/database/alerts', async (request, response) => {
  try {
    const subject = typeof request.body.subject === 'string'
      ? request.body.subject.trim()
      : ''
    const message = typeof request.body.message === 'string'
      ? request.body.message.trim()
      : ''

    if (!subject || !message) {
      return response.status(400).json({
        error: 'INVALID_ALERT',
        message: 'Subject and message are required.',
      })
    }

    const alert = await createAlert({ subject, message })
    response.status(201).json({ alert })
  } catch (error) {
    console.error('Error creating alert:', error.message)
    response.status(500).json({
      error: 'DATABASE_ERROR',
      message: error.message,
    })
  }
})

app.patch('/api/database/alerts/:id/read', async (request, response) => {
  try {
    const alert = await markAlertRead(request.params.id)

    if (!alert) {
      return response.status(404).json({
        error: 'ALERT_NOT_FOUND',
        message: 'Alert not found',
      })
    }

    response.json({ alert })
  } catch (error) {
    console.error('Error marking alert as read:', error.message)
    response.status(500).json({
      error: 'DATABASE_ERROR',
      message: error.message,
    })
  }
})