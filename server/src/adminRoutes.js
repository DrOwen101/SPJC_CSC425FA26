import express from 'express'
import { pool } from './db.js'
import { requireAuth, requireRole } from './auth.js'

// Lab 13: admin-only routes. Every request must come from a signed-in admin
// account. Students get 403 and faculty get 403, even with a valid token.
export const adminRouter = express.Router()
adminRouter.use(requireAuth, requireRole('admin'))

function badRequest(message) {
  return Object.assign(new Error(message), { status: 400 })
}

function parseId(value, label) {
  if (!/^[1-9][0-9]{0,8}$/.test(String(value))) throw badRequest(`The ${label} id must be a positive whole number.`)
  return Number(value)
}

const conflict = (response, message) => response.status(409).json({ error: message })

// ---------- User Management (new, design: "User Management") ----------

// GET /api/admin/users → every sign-in account with its role and status
adminRouter.get('/users', async (_request, response, next) => {
  try {
    const result = await pool.query(`
      SELECT u.id, u.login_email AS "loginEmail", u.role, u.is_active AS "isActive",
             COALESCE(ad.first_name || ' ' || ad.last_name, f.first_name || ' ' || f.last_name,
                      s.first_name || ' ' || s.last_name) AS name,
             (SELECT count(*)::int FROM student_dashboard.auth_sessions a
              WHERE a.user_id = u.id AND a.expires_at > now()) AS "activeSessions"
      FROM student_dashboard.app_users u
      LEFT JOIN student_dashboard.administrators ad ON ad.id = u.admin_id
      LEFT JOIN student_dashboard.faculty f ON f.id = u.faculty_id
      LEFT JOIN student_dashboard.students s ON s.id = u.student_id
      ORDER BY u.role, name`)
    response.json({ users: result.rows })
  } catch (error) {
    next(error)
  }
})

// PATCH /api/admin/users/:userId/status  { isActive: true | false }
// Turning an account off also ends its sessions, so its token stops working
// right away. Setting the same status again gives the same result.
adminRouter.patch('/users/:userId/status', async (request, response, next) => {
  const client = await pool.connect()
  try {
    const userId = parseId(request.params.userId, 'user')
    const isActive = request.body?.isActive
    if (typeof isActive !== 'boolean') throw badRequest('isActive must be true or false.')
    if (userId === request.user.id && !isActive) {
      return conflict(response, 'You cannot deactivate the account you are signed in with.')
    }

    await client.query('BEGIN')
    const result = await client.query(
      `UPDATE student_dashboard.app_users SET is_active = $1 WHERE id = $2
       RETURNING id, login_email AS "loginEmail", role, is_active AS "isActive"`,
      [isActive, userId],
    )
    if (result.rowCount === 0) {
      await client.query('ROLLBACK')
      return response.status(404).json({ error: `No account with id ${userId}.` })
    }
    let endedSessions = 0
    if (!isActive) {
      // Every session row is removed. Only the ones that had not expired yet are counted.
      const ended = await client.query(
        'DELETE FROM student_dashboard.auth_sessions WHERE user_id = $1 RETURNING expires_at > now() AS active', [userId])
      endedSessions = ended.rows.filter((row) => row.active).length
    }
    await client.query('COMMIT')
    response.json({ user: result.rows[0], endedSessions })
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    next(error)
  } finally {
    client.release()
  }
})

// ---------- Course Management (new, design: "Course Management") ----------

// GET /api/admin/faculty → faculty members for the instructor dropdown
adminRouter.get('/faculty', async (_request, response, next) => {
  try {
    const result = await pool.query(`
      SELECT id, employee_number AS "employeeNumber", first_name || ' ' || last_name AS name
      FROM student_dashboard.faculty ORDER BY last_name, first_name`)
    response.json({ faculty: result.rows })
  } catch (error) {
    next(error)
  }
})

// GET /api/admin/sections → every section, across every instructor
adminRouter.get('/sections', async (_request, response, next) => {
  try {
    const result = await pool.query(`
      SELECT cs.id, c.course_code AS "courseCode", c.title, cs.section_number AS "sectionNumber",
             cs.term_code AS "termCode", cs.instructor_id AS "instructorId",
             f.first_name || ' ' || f.last_name AS "instructorName", cs.capacity,
             count(e.id)::int AS "studentCount", count(e.final_grade)::int AS "gradedCount"
      FROM student_dashboard.course_sections cs
      JOIN student_dashboard.courses c ON c.id = cs.course_id
      JOIN student_dashboard.faculty f ON f.id = cs.instructor_id
      LEFT JOIN student_dashboard.enrollments e ON e.section_id = cs.id
      GROUP BY cs.id, c.course_code, c.title, f.first_name, f.last_name
      ORDER BY cs.term_code, c.course_code, cs.section_number`)
    response.json({ sections: result.rows })
  } catch (error) {
    next(error)
  }
})

// PUT /api/admin/sections/:sectionId  { instructorId, capacity }
// Assigns the instructor and sets the seat limit. Sending the same values
// again gives the same result. Capacity cannot drop below current enrollment.
adminRouter.put('/sections/:sectionId', async (request, response, next) => {
  try {
    const sectionId = parseId(request.params.sectionId, 'section')
    const instructorId = parseId(request.body?.instructorId, 'instructor')
    const capacity = request.body?.capacity
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 300) {
      throw badRequest('capacity must be a whole number from 1 to 300.')
    }

    // The enrollment count is checked in the same statement as the update.
    const result = await pool.query(`
      UPDATE student_dashboard.course_sections cs
      SET instructor_id = $2, capacity = $3
      WHERE cs.id = $1
        AND $3 >= (SELECT count(*) FROM student_dashboard.enrollments e WHERE e.section_id = cs.id)
      RETURNING cs.id, cs.instructor_id AS "instructorId", cs.capacity`,
    [sectionId, instructorId, capacity])
    if (result.rowCount === 0) {
      const found = await pool.query(
        `SELECT (SELECT count(*)::int FROM student_dashboard.enrollments WHERE section_id = $1) AS enrolled
         FROM student_dashboard.course_sections WHERE id = $1`, [sectionId])
      if (found.rowCount === 0) return response.status(404).json({ error: `No section with id ${sectionId}.` })
      return conflict(response, `Capacity cannot be lower than the ${found.rows[0].enrolled} students already enrolled.`)
    }
    response.json({ section: result.rows[0] })
  } catch (error) {
    next(error)
  }
})

// ---------- Enrollment Management (repurposed from the faculty Class Roster) ----------

// GET /api/admin/sections/:sectionId/roster → students in ANY section
adminRouter.get('/sections/:sectionId/roster', async (request, response, next) => {
  try {
    const sectionId = parseId(request.params.sectionId, 'section')
    const section = await pool.query('SELECT 1 FROM student_dashboard.course_sections WHERE id = $1', [sectionId])
    if (section.rowCount === 0) return response.status(404).json({ error: `No section with id ${sectionId}.` })
    const result = await pool.query(`
      SELECT e.id AS "enrollmentId", s.id AS "studentId", s.first_name AS "firstName",
             s.last_name AS "lastName", s.email, m.name AS "majorName",
             e.final_grade AS "finalGrade", e.grade_posted_at AS "gradePostedAt"
      FROM student_dashboard.enrollments e
      JOIN student_dashboard.students s ON s.id = e.student_id
      JOIN student_dashboard.majors m ON m.id = s.major_id
      WHERE e.section_id = $1
      ORDER BY s.last_name, s.first_name`, [sectionId])
    response.json({ roster: result.rows })
  } catch (error) {
    next(error)
  }
})

// GET /api/admin/students → active students for the "add a student" dropdown
adminRouter.get('/students', async (_request, response, next) => {
  try {
    const result = await pool.query(`
      SELECT s.id, s.first_name || ' ' || s.last_name AS name, s.email, m.name AS "majorName"
      FROM student_dashboard.students s
      JOIN student_dashboard.majors m ON m.id = s.major_id
      WHERE s.is_active
      ORDER BY s.last_name, s.first_name`)
    response.json({ students: result.rows })
  } catch (error) {
    next(error)
  }
})

// POST /api/admin/sections/:sectionId/enrollments  { studentId }
// 201 when the student is added. 200 when they were already enrolled, so a
// retry after a timeout does not create a second row or a misleading error.
adminRouter.post('/sections/:sectionId/enrollments', async (request, response, next) => {
  const client = await pool.connect()
  try {
    const sectionId = parseId(request.params.sectionId, 'section')
    const studentId = parseId(request.body?.studentId, 'student')

    await client.query('BEGIN')
    // FOR UPDATE makes two enrollments into the same section wait their turn,
    // so the seat count cannot pass the capacity.
    const section = await client.query(
      'SELECT capacity FROM student_dashboard.course_sections WHERE id = $1 FOR UPDATE', [sectionId])
    if (section.rowCount === 0) {
      await client.query('ROLLBACK')
      return response.status(404).json({ error: `No section with id ${sectionId}.` })
    }
    const student = await client.query(
      'SELECT is_active, first_name || \' \' || last_name AS name FROM student_dashboard.students WHERE id = $1', [studentId])
    if (student.rowCount === 0) {
      await client.query('ROLLBACK')
      return response.status(404).json({ error: `No student with id ${studentId}.` })
    }

    const existing = await client.query(
      'SELECT id FROM student_dashboard.enrollments WHERE student_id = $1 AND section_id = $2', [studentId, sectionId])
    if (existing.rowCount === 1) {
      await client.query('COMMIT')
      return response.status(200).json({ enrollment: { enrollmentId: existing.rows[0].id, studentId, sectionId }, created: false })
    }
    if (!student.rows[0].is_active) {
      await client.query('ROLLBACK')
      return conflict(response, `${student.rows[0].name} is not an active student.`)
    }
    const seats = await client.query(
      'SELECT count(*)::int AS enrolled FROM student_dashboard.enrollments WHERE section_id = $1', [sectionId])
    if (seats.rows[0].enrolled >= section.rows[0].capacity) {
      await client.query('ROLLBACK')
      return conflict(response, `This section is full (${section.rows[0].capacity} of ${section.rows[0].capacity} seats).`)
    }

    const inserted = await client.query(
      `INSERT INTO student_dashboard.enrollments (student_id, section_id) VALUES ($1, $2)
       RETURNING id AS "enrollmentId", student_id AS "studentId", section_id AS "sectionId"`,
      [studentId, sectionId])
    await client.query('COMMIT')
    response.status(201).json({ enrollment: inserted.rows[0], created: true })
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    next(error)
  } finally {
    client.release()
  }
})

// DELETE /api/admin/sections/:sectionId/enrollments/:enrollmentId → 204
// An enrollment with a posted final grade is part of the academic record,
// so it is kept. The faculty member must clear the grade first.
adminRouter.delete('/sections/:sectionId/enrollments/:enrollmentId', async (request, response, next) => {
  try {
    const sectionId = parseId(request.params.sectionId, 'section')
    const enrollmentId = parseId(request.params.enrollmentId, 'enrollment')
    const result = await pool.query(
      `DELETE FROM student_dashboard.enrollments
       WHERE id = $1 AND section_id = $2 AND final_grade IS NULL`, [enrollmentId, sectionId])
    if (result.rowCount === 1) return response.status(204).end()

    const found = await pool.query(
      'SELECT final_grade FROM student_dashboard.enrollments WHERE id = $1 AND section_id = $2', [enrollmentId, sectionId])
    if (found.rowCount === 0) {
      return response.status(404).json({ error: `No enrollment ${enrollmentId} in section ${sectionId}. It may already be removed.` })
    }
    return conflict(response, `This enrollment has a posted final grade (${found.rows[0].final_grade}), so it cannot be removed.`)
  } catch (error) {
    next(error)
  }
})

// ---------- Enrollment Report (repurposed from the faculty Section GPA Summary) ----------

// GET /api/admin/reports/enrollment → every section with its posted grades.
// The browser averages the grades with the same gradeScale.ts the student
// GPA card and the faculty summary use.
adminRouter.get('/reports/enrollment', async (_request, response, next) => {
  try {
    const result = await pool.query(`
      SELECT cs.id, c.course_code AS "courseCode", c.title, cs.section_number AS "sectionNumber",
             cs.term_code AS "termCode", f.first_name || ' ' || f.last_name AS "instructorName",
             cs.capacity, count(e.id)::int AS "studentCount",
             COALESCE(array_agg(e.final_grade) FILTER (WHERE e.final_grade IS NOT NULL), '{}') AS grades
      FROM student_dashboard.course_sections cs
      JOIN student_dashboard.courses c ON c.id = cs.course_id
      JOIN student_dashboard.faculty f ON f.id = cs.instructor_id
      LEFT JOIN student_dashboard.enrollments e ON e.section_id = cs.id
      GROUP BY cs.id, c.course_code, c.title, f.first_name, f.last_name
      ORDER BY cs.term_code, c.course_code, cs.section_number`)
    response.json({ sections: result.rows })
  } catch (error) {
    next(error)
  }
})

// Clear status codes for every failure. SQL and passwords never reach the browser.
// eslint-disable-next-line no-unused-vars
adminRouter.use((error, _request, response, _next) => {
  if (error.status === 400) return response.status(400).json({ error: error.message })
  if (error.code === '23503') return response.status(400).json({ error: 'That instructor, student, or section does not exist.' })
  if (['23514', '22P02', '22001', '22003'].includes(error.code)) {
    return response.status(400).json({ error: 'One of the values is not allowed by the database.' })
  }
  console.error('Admin request failed:', error.code || error.name, error.message)
  response.status(503).json({ error: 'The database is unavailable. Nothing was saved. Please try again.' })
})
