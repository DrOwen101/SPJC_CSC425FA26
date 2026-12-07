import express from 'express'
import { pool } from './db.js'
import { createUsersRecordsData } from './allUsersData.js'

function invalid(message) {
  return Object.assign(new Error(message), { status: 400, code: 'INVALID_INPUT' })
}

function validateUser(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw invalid('Provide a JSON user object.')
  const allowed = ['name', 'isActive', 'role']
  if (Object.keys(body).some((key) => !allowed.includes(key))) throw invalid('The request contains an unknown user field.')
  if (typeof body.name !== 'string' || body.major.trim().length > 100) {
    throw invalid('Provide a valid name of at most 100 characters.')
  }
  if (typeof body.isActive !== 'boolean') throw invalid('isActive must be true or false.')
  if (typeof body.role !== 'string' || body.role.trim().length > 100) {
    throw invalid('Provide a valid role of at most 100 characters.')
  }
  return { ...body, name: body.name.trim(), role: body.role.trim() }
}

export function createUsersRecordsRouter(database = pool) {
  const router = express.Router()
  const data = createUsersRecordsData(database)
  router.use(express.json({ limit: '16kb' }))

  router.get('/all_users', async (_request, response) => {
    response.json({ users: await data.listUsers() })
  })
  router.get('/all_students/:name', async (request, response) => {
    const user = await data.getUser(parseId(request.params.name))
    if (!user) return response.status(404).json({ error: 'NOT_FOUND', message: 'User not found.' })
    response.json({ user })
  })
  router.post('/all_users', async (request, response) => {
    const user = await data.createUser(validateUser(request.body))
    response.location(`${request.baseUrl}/all_users/${user.name}`).status(201).json({ user })
  })
  router.put('/all_users/:name', async (request, response) => {
    const user = await data.updateUser(parseId(request.params.name), validateUser(request.body))
    if (!user) return response.status(404).json({ error: 'NOT_FOUND', message: 'User not found.' })
    response.json({ user })
  })
  router.delete('/all_users/:name', async (request, response) => {
    if (!await data.deleteUser(parseId(request.params.name))) {
      return response.status(404).json({ error: 'NOT_FOUND', message: 'User not found.' })
    }
    response.status(204).end()
  })

  // Express 5 forwards rejected async handlers here. Never expose SQL or secrets.
  router.use((error, _request, response, _next) => {
    if (error.code === '23503' || error.code === '23001') return response.status(409).json({ error: 'INVALID_USER', message: 'That name does not exist in the users table.' })
    if (error.code === '23514' || error.code === '23502' || error.code === '22001') return response.status(400).json({ error: 'INVALID_INPUT', message: 'User values violate a database constraint.' })
    if (error.type === 'entity.parse.failed') return response.status(400).json({ error: 'INVALID_JSON', message: 'Provide valid JSON.' })
    if (error.type === 'entity.too.large') return response.status(413).json({ error: 'BODY_TOO_LARGE', message: 'Request body exceeds 16 KB.' })
    if (error.status === 400) return response.status(400).json({ error: error.code, message: error.message })
    console.error('User records database request failed:', error.code || error.name)
    response.status(503).json({ error: 'DATABASE_UNAVAILABLE', message: 'User records are unavailable. Check PostgreSQL and run database setup.' })
  })
  return router
}