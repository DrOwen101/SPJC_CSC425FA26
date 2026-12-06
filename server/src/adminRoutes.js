import { createHash, timingSafeEqual } from 'node:crypto'
import express from 'express'
import { pool } from './db.js'

export const adminRouter = express.Router()

function hash(value) {
  return createHash('sha256').update(value).digest()
}

adminRouter.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')

  const password = process.env.LAB13_ADMIN_PASSWORD
  if (!password) {
    return res.status(503).json({ error: 'Admin sign-in is not configured.' })
  }

  const authorization = req.get('authorization')
  if (!authorization) {
    return res.status(401).json({ error: 'Admin sign-in is required.' })
  }

  const credentials = authorization.match(/^Basic ([A-Za-z0-9+/]+={0,2})$/i)
  if (!credentials || !timingSafeEqual(
    hash(Buffer.from(credentials[1], 'base64')),
    hash(`admin:${password}`),
  )) {
    return res.status(403).json({ error: 'Valid admin credentials are required.' })
  }

  next()
})

adminRouter.get('/session', (_req, res) => {
  res.json({ username: 'admin', role: 'admin' })
})

adminRouter.get('/system-status', async (_req, res) => {
  let database = 'disconnected'
  let studentDirectory = 'unknown'
  let attendanceReport = 'unknown'

  try {
    const { rows: [checks] } = await pool.query(`
      SELECT
        to_regclass('lab10.students') IS NOT NULL
          AND to_regclass('lab12.enrollments') IS NOT NULL
          AS student_directory,
        to_regclass('lab12.courses') IS NOT NULL
          AND to_regclass('lab12.class_attendance') IS NOT NULL
          AS attendance_report
    `)

    database = 'connected'
    studentDirectory = checks.student_directory ? 'ready' : 'tables missing'
    attendanceReport = checks.attendance_report ? 'ready' : 'tables missing'
  } catch (error) {
    console.error('Admin database readiness check failed:', error)
  }

  res.json({
    api: 'running',
    database,
    studentDirectory,
    attendanceReport,
    checkedAt: new Date().toISOString(),
  })
})

adminRouter.get('/alerts', async (_req, res) => {
  const { rows } = await pool.query(`
    SELECT id, title, message,
           created_at AS "createdAt", resolved_at AS "resolvedAt"
    FROM lab13.admin_alerts
    ORDER BY (resolved_at IS NOT NULL), created_at DESC, id DESC
  `)

  res.json({ alerts: rows })
})

adminRouter.post('/alerts', async (req, res) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : ''
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : ''

  if (!title || title.length > 100 || !message || message.length > 500) {
    return res.status(400).json({
      error: 'Enter a title of 1–100 characters and a message of 1–500 characters.',
    })
  }

  const { rows: [alert] } = await pool.query(`
    INSERT INTO lab13.admin_alerts (title, message)
    VALUES ($1, $2)
    RETURNING id, title, message,
              created_at AS "createdAt", resolved_at AS "resolvedAt"
  `, [title, message])

  res.status(201).json(alert)
})

adminRouter.put('/alerts/:id/resolve', async (req, res) => {
  const id = Number(req.params.id)

  if (!/^[1-9]\d*$/.test(req.params.id) || !Number.isInteger(id) || id > 2147483647) {
    return res.status(400).json({ error: 'Enter a valid alert ID.' })
  }

  const { rows: [alert] } = await pool.query(`
    UPDATE lab13.admin_alerts
    SET resolved_at = COALESCE(resolved_at, CURRENT_TIMESTAMP)
    WHERE id = $1
    RETURNING id, title, message,
              created_at AS "createdAt", resolved_at AS "resolvedAt"
  `, [id])

  if (!alert) {
    return res.status(404).json({ error: 'Alert not found.' })
  }

  res.json(alert)
})

adminRouter.get('/student-directory', async (req, res) => {
  const search = req.query.q ?? ''

  if (typeof search !== 'string' || search.length > 100) {
    return res.status(400).json({ error: 'Enter a search of up to 100 characters.' })
  }

  const { rows } = await pool.query(`
    SELECT
      s.student_id AS "studentID",
      s.first_name AS "firstName",
      s.last_name AS "lastName",
      s.major,
      COUNT(e.course_code)::integer AS "courseCount"
    FROM lab10.students s
    LEFT JOIN lab12.enrollments e ON e.student_id = s.student_id
    WHERE $1 = ''
       OR strpos(lower(s.first_name || ' ' || s.last_name), lower($1)) > 0
       OR strpos(s.student_id, $1) > 0
       OR strpos(lower(s.major), lower($1)) > 0
    GROUP BY s.student_id, s.first_name, s.last_name, s.major
    ORDER BY s.last_name, s.first_name, s.student_id
  `, [search.trim()])

  res.json({ students: rows })
})

adminRouter.get('/attendance-report', async (req, res) => {
  const course = req.query.course ?? ''

  if (typeof course !== 'string' || course.length > 30) {
    return res.status(400).json({ error: 'Enter a course code of up to 30 characters.' })
  }

  const { rows } = await pool.query(`
    SELECT
      c.code AS "courseCode",
      c.title,
      COUNT(a.id)::integer AS "total",
      (COUNT(a.id) FILTER (WHERE a.status = 'present'))::integer AS "present",
      (COUNT(a.id) FILTER (WHERE a.status = 'absent'))::integer AS "absent",
      (COUNT(a.id) FILTER (WHERE a.status = 'late'))::integer AS "late"
    FROM lab12.courses c
    LEFT JOIN lab12.class_attendance a ON a.course_code = c.code
    WHERE $1 = '' OR c.code = $1
    GROUP BY c.code, c.title
    ORDER BY c.code
  `, [course.trim().toUpperCase()])

  res.json({ courses: rows })
})

adminRouter.use((error, _req, res, _next) => {
  console.error('Admin API request failed:', error)
  res.status(500).json({ error: 'Unable to complete the admin request.' })
})