import express from 'express'
import { pool } from './db.js'
import {createCourse} from './courseData.js'
import { requireRole } from './auth.js'

function invalid(message) {
  return Object.assign(new Error(message), { status: 400 })
}

export function createCourseRouter(database=pool){
    const router = express.Router()
    const data = createCourse(database)

  function validateCourseSection(body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw invalid('Provide a course section object.')
    if (!Number.isInteger(body.course_id) || body.course_id < 1) throw invalid('Choose a valid course.')
    if (!Number.isInteger(body.term_id) || body.term_id < 1) throw invalid('Choose a valid academic term.')
    if (typeof body.section_number !== 'string' || !body.section_number.trim() || body.section_number.trim().length > 10) throw invalid('Section number must contain 1–10 characters.')
    if (!Number.isInteger(body.instructor_id) || body.instructor_id < 1) throw invalid('Choose a valid instructor.')
    if (!Number.isInteger(body.grading_scheme_id) || body.grading_scheme_id < 1) throw invalid('Choose a valid grading scheme.')
    if (typeof body.course_code_snapshot !== 'string' || !body.course_code_snapshot.trim() || body.course_code_snapshot.trim().length > 20) throw invalid('Course code must contain 1–20 characters.')
    if (typeof body.title_snapshot !== 'string' || !body.title_snapshot.trim() || body.title_snapshot.trim().length > 160) throw invalid('Course title must contain 1–160 characters.')
    if (!Number.isFinite(body.credit_hours) || body.credit_hours <= 0 || body.credit_hours > 12) throw invalid('Credit hours must be greater than zero and at most 12.')
    if (!Number.isInteger(body.capacity) || body.capacity <= 0) throw invalid('Capacity must be a positive whole number.')
    if (!['in_person', 'online', 'hybrid'].includes(body.delivery_mode)) throw invalid('Choose a valid delivery mode.')
    return {
      ...body,
      section_number: body.section_number.trim(),
      course_code_snapshot: body.course_code_snapshot.trim(),
      title_snapshot: body.title_snapshot.trim(),
    }
  }

    router.get('/status', requireRole('faculty', 'admin'), async (_request, response) => {
        const courses = await data.listCourses()
    response.json({ status: 'ok', service: 'Course sections API', courseSectionCount: courses.length })
    })
  router.get('/course_sections', requireRole('faculty', 'admin'), async (_request, response) => {
        response.json({ courses: await data.listCourses() })
    })
  router.get('/course_sections/:id', requireRole('faculty', 'admin'), async (request, response) => {
      if (!/^[1-9]\d*$/.test(request.params.id)) throw invalid('Course section ID must be a positive integer.')
        const course = await data.getCourse(Number(request.params.id))
        if (!course) return response.status(404).json({ error: 'NOT_FOUND', message: 'Course section not found.' })
        response.json({ course })
    })
    router.post('/course_sections', requireRole('admin'), async (request, response) => {
      const course = await data.createCourse(validateCourseSection(request.body))
      response.status(201).json({ course })
      })
    router.put('/course_sections/:id', requireRole('admin'), async (request, response) => {
      if (!/^[1-9]\d*$/.test(request.params.id)) throw invalid('Course section ID must be a positive integer.')
      const course = await data.updateCourse(Number(request.params.id), validateCourseSection(request.body))
      if (!course) return response.status(404).json({ error: 'NOT_FOUND', message: 'Course section not found.' })
      response.json({ course })
      })
    router.delete('/course_sections/:id', requireRole('admin'), async (request, response) => {
      if (!/^[1-9]\d*$/.test(request.params.id)) throw invalid('Course section ID must be a positive integer.')
      const deleted = await data.deleteCourse(Number(request.params.id))
      if (!deleted) return response.status(404).json({ error: 'NOT_FOUND', message: 'Course section not found.' })
      response.status(204).end()
      })
  router.use((error, _request, response, _next) => {
        if (error.status === 400) return response.status(400).json({ error: 'INVALID_INPUT', message: error.message })
      if (error.code === '23505') return response.status(409).json({ error: 'SECTION_EXISTS', message: 'That course already has a section with this number for the selected term.' })
      if (error.code === '23503' || error.code === '23001') return response.status(409).json({ error: 'SECTION_IN_USE', message: 'This course section is referenced by assignments or enrollments and cannot be deleted.' })
      if (error.code === '23514' || error.code === '23502' || error.code === '22001') return response.status(400).json({ error: 'INVALID_INPUT', message: 'Course section fields violate a database constraint.' })
      console.error('Course section database request failed:', error.code || error.name)
        response.status(503).json({ error: 'DATABASE_UNAVAILABLE', message: 'Course data is unavailable. Check PostgreSQL and run database setup.' })
    })
  return router
}
