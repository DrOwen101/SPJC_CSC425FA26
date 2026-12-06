import express from 'express'
import { pool } from './db.js'
import { createCourseCatalogData } from './courseCatalogData.js'
import { requireRole } from './auth.js'

function invalid(message) {
  return Object.assign(new Error(message), { status: 400 })
}

function validateCourse(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw invalid('Provide a course object.')
  if (typeof body.course_code !== 'string' || !body.course_code.trim() || body.course_code.trim().length > 20) {
    throw invalid('Course code must contain 1–20 characters.')
  }
  if (typeof body.title !== 'string' || !body.title.trim() || body.title.trim().length > 160) {
    throw invalid('Course title must contain 1–160 characters.')
  }
  if (!Number.isFinite(body.default_credit_hours) || body.default_credit_hours <= 0 || body.default_credit_hours > 12) {
    throw invalid('Credit hours must be greater than zero and at most 12.')
  }
  if (typeof body.is_active !== 'boolean') throw invalid('Course status must be true or false.')
  return {
    course_code: body.course_code.trim(),
    title: body.title.trim(),
    default_credit_hours: body.default_credit_hours,
    is_active: body.is_active,
  }
}

export function createCourseCatalogRouter(database = pool) {
  const router = express.Router()
  const data = createCourseCatalogData(database)

  router.get('/courses', requireRole('admin'), async (_request, response) => {
    response.json({ courses: await data.listCourses() })
  })

  router.get('/courses/:id', requireRole('admin'), async (request, response) => {
    if (!/^[1-9]\d*$/.test(request.params.id)) throw invalid('Course ID must be a positive integer.')
    const course = await data.getCourse(Number(request.params.id))
    if (!course) return response.status(404).json({ error: 'NOT_FOUND', message: 'Course not found.' })
    response.json({ course })
  })

  router.post('/courses', requireRole('admin'), async (request, response) => {
    const course = await data.createCourse(validateCourse(request.body))
    response.status(201).json({ course })
  })

  router.put('/courses/:id', requireRole('admin'), async (request, response) => {
    if (!/^[1-9]\d*$/.test(request.params.id)) throw invalid('Course ID must be a positive integer.')
    const course = await data.updateCourse(Number(request.params.id), validateCourse(request.body))
    if (!course) return response.status(404).json({ error: 'NOT_FOUND', message: 'Course not found.' })
    response.json({ course })
  })

  router.delete('/courses/:id', requireRole('admin'), async (request, response) => {
    if (!/^[1-9]\d*$/.test(request.params.id)) throw invalid('Course ID must be a positive integer.')
    const deleted = await data.deleteCourse(Number(request.params.id))
    if (!deleted) return response.status(404).json({ error: 'NOT_FOUND', message: 'Course not found.' })
    response.status(204).end()
  })

  router.use((error, _request, response, _next) => {
    if (error.status === 400) return response.status(400).json({ error: 'INVALID_INPUT', message: error.message })
    if (error.code === '23505') return response.status(409).json({ error: 'COURSE_CODE_EXISTS', message: 'A course with that code already exists.' })
    if (error.code === '23503' || error.code === '23001') return response.status(409).json({ error: 'COURSE_HAS_SECTIONS', message: 'This course has sections and cannot be deleted.' })
    console.error('Course catalog request failed:', error.code || error.name)
    response.status(503).json({ error: 'DATABASE_UNAVAILABLE', message: 'Course catalog is unavailable. Check PostgreSQL and run database setup.' })
  })

  return router
}