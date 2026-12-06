import 'dotenv/config'
import { readFileSync } from 'node:fs'
import cors from 'cors'
import express from 'express'
import { checkDatabase } from './db.js'
import { attendanceRouter } from './attendanceRoutes.js'
import { facultyRouter } from './facultyRoutes.js'
import { adminRouter } from './adminRoutes.js'

export const app = express()

app.use(cors({ origin: 'http://localhost:5173' }))
app.use(express.json())

// PostgreSQL routes for the dashboards.
app.use('/api/attendance', attendanceRouter)
app.use('/api/faculty', facultyRouter)
app.use('/api/admin', adminRouter)

// Fictional data for the Student Lookup exercise.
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

// Load the fictional transcript data.
const { students: transcripts } = JSON.parse(
  readFileSync(
    new URL('./data/transcripts.json', import.meta.url),
    'utf8'
  )
)

const teachingApi = express.Router()

teachingApi.use(
  ['/status', '/students', '/transcripts'],
  cors({ methods: ['GET', 'HEAD', 'OPTIONS'] })
)

teachingApi.get('/status', (_request, response) => {
  response.json({
    status: 'ok',
    service: 'Mock transcript API',
    studentCount: mockStudents.length,
  })
})

teachingApi.get('/students', (_request, response) => {
  response.json({ students: mockStudents })
})

function getTranscript(request, response) {
  const studentID =
    request.params.studentID ?? request.query.studentID

  if (
    typeof studentID !== 'string' ||
    !/^\d{4}$/.test(studentID)
  ) {
    return response.status(400).json({
      error: 'INVALID_STUDENT_ID',
      message:
        'Provide a four-digit studentID, for example /api/transcripts/1001.',
    })
  }

  const student = transcripts.find(
    (student) => student.studentID === studentID
  )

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

app.use('/api', teachingApi)

app.get('/', (_request, response) => {
  response.json({
    message: 'CSC 425 API',
    description: 'Fictional student data for coursework.',
    endpoints: {
      students: '/api/students',
      transcript: '/api/transcripts/1001',
      transcriptQuery: '/api/transcripts?studentID=1001',
      attendance: '/api/attendance',
      status: '/api/status',
      databaseHealth: '/api/health',
    },
  })
})

app.get('/api/health', async (_request, response) => {
  try {
    const database = await checkDatabase()

    response.json({
      status: 'ok',
      database: 'connected',
      timestamp: database.current_time,
    })
  } catch (error) {
    console.error('Database health check failed:', error)

    response.status(503).json({
      status: 'error',
      database: 'disconnected',
      message: 'Unable to connect to the database',
    })
  }
})