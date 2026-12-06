import 'dotenv/config'
import cors from 'cors'
import express from 'express'
import { checkDatabase } from './db.js'
import { createStudentRecordsRouter } from './studentRecordsRoutes.js'
import { createAcademicRouter } from './academicRoutes.js'
import { createCourseRouter } from './courseRoutes.js'
import { createFacultyRouter } from './FacultyRoutes.js'
import { createAssignmentRouter } from './assignmentRoutes.js'
import { createCourseCatalogRouter } from './courseCatalogRoutes.js'
import { createGradingSchemeRouter } from './gradingSchemeRoutes.js'
import { createAuthRouter, requireAuthenticated } from './auth.js'

export const app = express()

app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173', credentials: true }))
app.use(express.json())
app.use('/api/auth', createAuthRouter())
app.get('/api/health', async (_request, response) => {
  try {
    const database = await checkDatabase()
    response.json({ status: 'ok', database: 'connected', timestamp: database.current_time })
  } catch (error) {
    console.error('Database health check failed:', error.code || error.name)
    response.status(503).json({ status: 'error', database: 'disconnected', message: 'Database unavailable. Check the server database configuration.' })
  }
})
app.use('/api', requireAuthenticated())
app.use('/api', createAcademicRouter())
app.use('/api/dashboard', createStudentRecordsRouter())
app.use('/api/dashboard', createCourseRouter())
app.use('/api/dashboard', createGradingSchemeRouter())
app.use('/api/dashboard', createCourseCatalogRouter())
app.use('/api/dashboard', createFacultyRouter())
app.use('/api/dashboard', createAssignmentRouter())
app.get('/', (_request, response) => {
  response.json({
    message: 'CSC 425 API',
    description: 'Student records and transcripts stored in PostgreSQL.',
    endpoints: {
      students: '/api/students',
      transcript: '/api/transcripts/1',
      transcriptQuery: '/api/transcripts?name=Avery%20Morgan',
      status: '/api/status',
      databaseHealth: '/api/health',
      studentRecords: '/api/dashboard/students',
      majors: '/api/dashboard/majors',
    },
  })
})
