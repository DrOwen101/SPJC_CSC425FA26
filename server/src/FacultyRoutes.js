import express from 'express'
import { pool } from './db.js'
import {createFaculty} from './facultyData.js'
import { requireRole } from './auth.js'

function invalid(message) {
  return Object.assign(new Error(message), { status: 400 })
}

export function createFacultyRouter(database=pool){
  const router = express.Router()
  const data = createFaculty(database)

      function validateFaculty(body) {
            if (!body || typeof body !== 'object' || Array.isArray(body)) throw invalid('Provide a faculty object.')
            const allowedFields = ['employee_number', 'first_name', 'last_name', 'email', 'isActive', 'is_active']
            if (Object.keys(body).some((field) => !allowedFields.includes(field))) throw invalid('The request contains an unknown faculty field.')

            for (const [field, label, maxLength] of [
                  ['employee_number', 'Employee number', 20],
                  ['first_name', 'First name', 60],
                  ['last_name', 'Last name', 60],
            ]) {
                  if (typeof body[field] !== 'string' || !body[field].trim() || body[field].trim().length > maxLength) {
                        throw invalid(`${label} must contain 1–${maxLength} characters.`)
                  }
            }

            if (typeof body.email !== 'string' || body.email.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())) {
                  throw invalid('Provide a valid email address of at most 254 characters.')
            }

            const isActive = body.isActive ?? body.is_active
            if (typeof isActive !== 'boolean') throw invalid('isActive must be true or false.')

            return {
                  employee_number: body.employee_number.trim(),
                  first_name: body.first_name.trim(),
                  last_name: body.last_name.trim(),
                  email: body.email.trim().toLowerCase(),
                  is_active: isActive,
            }
      }

      router.get('/status', requireRole('faculty', 'admin'), async (_request, response) => {
                        const faculty = await data.listFaculty()
                        response.json({ status: 'ok', service: 'Faculty API', facultyCount: faculty.length })
  })

      router.get('/faculty', requireRole('faculty', 'admin'), async (_request, response) => {
        response.json({ faculty: await data.listFaculty() })
  })
  
      router.get('/faculty/:id', requireRole('faculty', 'admin'), async (request, response) => {
                        if (!/^[1-9]\d*$/.test(request.params.id)) throw invalid('Faculty ID must be a positive integer.')
        const faculty = await data.getFaculty(Number(request.params.id))
        if (!faculty) return response.status(404).json({ error: 'NOT_FOUND', message: 'Faculty not found.' })
        response.json({ faculty })
  })

      router.post('/faculty', requireRole('admin'), async (request, response) => {
            const faculty = await data.createFaculty(validateFaculty(request.body))
            response.status(201).json({ faculty })
      })

      router.put('/faculty/:id', requireRole('admin'), async (request, response) => {
            if (!/^[1-9]\d*$/.test(request.params.id)) throw invalid('Faculty ID must be a positive integer.')
            const faculty = await data.updateFaculty(Number(request.params.id), validateFaculty(request.body))
            if (!faculty) return response.status(404).json({ error: 'NOT_FOUND', message: 'Faculty not found.' })
            response.json({ faculty })
      })

      router.delete('/faculty/:id', requireRole('admin'), async (request, response) => {
            if (!/^[1-9]\d*$/.test(request.params.id)) throw invalid('Faculty ID must be a positive integer.')
            const deleted = await data.deleteFaculty(Number(request.params.id))
            if (!deleted) return response.status(404).json({ error: 'NOT_FOUND', message: 'Faculty not found.' })
            response.status(204).end()
      })

  router.use((error, _request, response, _next) => {
        if (error.status === 400) return response.status(400).json({ error: 'INVALID_INPUT', message: error.message })
                        if (error.code === '23505') return response.status(409).json({ error: 'FACULTY_EXISTS', message: 'That employee number or email is already in use.' })
                        if (error.code === '23503' || error.code === '23001') return response.status(409).json({ error: 'FACULTY_IN_USE', message: 'This faculty member is assigned to course sections and cannot be deleted.' })
                        console.error('Faculty database request failed:', error.code || error.name)
        response.status(503).json({ error: 'DATABASE_UNAVAILABLE', message: 'Faculty data is unavailable. Check PostgreSQL and run database setup.' })
    })
  return router
}