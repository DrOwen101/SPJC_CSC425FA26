import express from 'express'
import { pool } from './db.js'
import { createGradingSchemeData } from './gradingSchemeData.js'
import { requireRole } from './auth.js'

export function createGradingSchemeRouter(database = pool) {
  const router = express.Router()
  const data = createGradingSchemeData(database)

  router.get('/grading_schemes', requireRole('admin'), async (_request, response) => {
    response.json({ gradingSchemes: await data.listGradingSchemes() })
  })

  router.use((error, _request, response, _next) => {
    console.error('Grading scheme request failed:', error.code || error.name)
    response.status(503).json({ error: 'DATABASE_UNAVAILABLE', message: 'Grading schemes are unavailable. Check PostgreSQL and run database setup.' })
  })

  return router
}