import express from 'express'
import { pool } from './db.js'
import { createCoursesRecordsData } from './courseRecordsData.js'

function invalid(message) {
  return Object.assign(new Error(message), { status: 400, code: 'INVALID_INPUT' })
}

function parseId(value) {
  if (!/^[1-9]\d*$/.test(value) || Number(value) > 2147483647) throw invalid('Course ID must be a positive integer.')
  return Number(value)
}

function validateCourse(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw invalid('Provide a JSON course object.')
  const allowed = ['courseTitle', 'sectionNumber', 'instructor', 'enrollment', 'seats', 'courseMaterials', 'isActive']
  if (Object.keys(body).some((key) => !allowed.includes(key))) throw invalid('The request contains an unknown course field.')
  if (typeof body.courseTitle !== 'string' || body.courseTitle.trim().length > 100) {
    throw invalid('Provide a valid course title of at most 100 characters.')
  }
  if (typeof body.sectionNumber !== 'string' || body.sectionNumber.trim().length > 50) {
    throw invalid('Provide a valid section number of at most 50 characters.')
  }
  if (typeof body.instructor !== 'string' || body.instructor.trim().length > 50) {
    throw invalid('Provide a valid instructor name of at most 50 characters.')
  }
  if (body.enrollment !== null && (!Number.isInteger(body.enrollment) || body.enrollment < 1)) {
    throw invalid('enrollment must be a positive integer or null.')
  }
  if (body.seats !== null && (!Number.isInteger(body.seats) || body.seats < 1)) {
    throw invalid('seats must be a positive integer or null.')
  }
  if (typeof body.courseMaterials !== 'string' || body.courseMaterials.trim().length > 10000) {
    throw invalid('Provide valid course materials of at most 10000 characters.')
  }
  return { ...body, courseTitle: body.courseTitle.trim(), sectionNumber: body.sectionNumber.trim(), instructor: body.instructor.trim(), courseMaterials: body.courseMaterials.trim().toLowerCase() }
}

export function createCourseRecordsRouter(database = pool) {
  const router = express.Router()
  const data = createCoursesRecordsData(database)
  router.use(express.json({ limit: '16kb' }))

  router.get('/courses', async (_request, response) => {
    response.json({ courses: await data.listCourses() })
  })
  router.get('/courses/:crn', async (request, response) => {
    const course = await data.getCourse(parseId(request.params.crn))
    if (!course) return response.status(404).json({ error: 'NOT_FOUND', message: 'Course not found.' })
    response.json({ course })
  })
  router.post('/courses', async (request, response) => {
    const course = await data.createCourse(validateCourse(request.body))
    response.location(`${request.baseUrl}/courses/${course.crn}`).status(201).json({ course })
  })
  router.put('/courses/:crn', async (request, response) => {
    const course = await data.updateCourse(parseId(request.params.crn), validateCourse(request.body))
    if (!course) return response.status(404).json({ error: 'NOT_FOUND', message: 'Course not found.' })
    response.json({ course })
  })
  router.delete('/courses/:crn', async (request, response) => {
    if (!await data.deleteCourse(parseId(request.params.crn))) {
      return response.status(404).json({ error: 'NOT_FOUND', message: 'Course not found.' })
    }
    response.status(204).end()
  })

  // Express 5 forwards rejected async handlers here. Never expose SQL or secrets.
  router.use((error, _request, response, _next) => {
    if (error.code === '23503' || error.code === '23001') return response.status(409).json({ error: 'INVALID_COURSE', message: 'That course ID does not exist in the course table.' })
    if (error.code === '23514' || error.code === '23502' || error.code === '22001') return response.status(400).json({ error: 'INVALID_INPUT', message: 'Course values violate a database constraint.' })
    if (error.type === 'entity.parse.failed') return response.status(400).json({ error: 'INVALID_JSON', message: 'Provide valid JSON.' })
    if (error.type === 'entity.too.large') return response.status(413).json({ error: 'BODY_TOO_LARGE', message: 'Request body exceeds 16 KB.' })
    if (error.status === 400) return response.status(400).json({ error: error.code, message: error.message })
    console.error('Course records database request failed:', error.code || error.name)
    response.status(503).json({ error: 'DATABASE_UNAVAILABLE', message: 'Course records are unavailable. Check PostgreSQL and run database setup.' })
  })
  return router
}