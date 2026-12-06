import { Router } from 'express'
import { pool } from './db.js'
import { requireRole } from './authMiddleware.js'

export const adminRouter = Router()

adminRouter.use(requireRole('administrator'))

const ABSENCE_THRESHOLD = 3

adminRouter.param('sectionId', async (request, response, next, value) => {
  const sectionId = Number(value)

  if (!Number.isSafeInteger(sectionId) || sectionId <= 0) {
    return response.status(400).json({
      error: 'Invalid section ID',
    })
  }

  try {
    const result = await pool.query(
      `SELECT id
       FROM faculty_dashboard.sections
       WHERE id = $1`,
      [sectionId]
    )

    if (!result.rows.length) {
      return response.status(404).json({
        error: 'Section not found',
      })
    }

    request.sectionId = sectionId
    next()
  } catch (error) {
    next(error)
  }
})

adminRouter.get('/sections', async (request, response, next) => {
  try {
    const result = await pool.query(
      `SELECT sec.id, c.course_code, c.course_name,
              sec.semester, sec.section_code,
              CONCAT(f.first_name, ' ', f.last_name)
                AS instructor
       FROM faculty_dashboard.sections sec
       JOIN student_dashboard.courses c
         ON c.id = sec.course_id
       JOIN faculty_dashboard.faculty f
         ON f.id = sec.faculty_id
       ORDER BY sec.semester, c.course_code, sec.section_code`
    )

    response.json({ sections: result.rows })
  } catch (error) {
    next(error)
  }
})

adminRouter.get('/enrollment-trends', async (request, response, next) => {
  try {
    const result = await pool.query(
      `SELECT sec.semester,
              COUNT(s.id)::int AS enrollment_count
       FROM faculty_dashboard.sections sec
       LEFT JOIN faculty_dashboard.section_enrollments se
         ON se.section_id = sec.id
       LEFT JOIN student_dashboard.students s
         ON s.id = se.student_id
         AND s.is_active = TRUE
       GROUP BY sec.semester
       ORDER BY
         SUBSTRING(sec.semester FROM '[0-9]{4}')::int,
         CASE SPLIT_PART(LOWER(sec.semester), ' ', 1)
           WHEN 'winter' THEN 1
           WHEN 'spring' THEN 2
           WHEN 'summer' THEN 3
           WHEN 'fall' THEN 4
           ELSE 5
         END,
         sec.semester`
    )

    response.json({ trends: result.rows })
  } catch (error) {
    next(error)
  }
})

adminRouter.get('/attendance-concerns', async (request, response, next) => {
  try {
    const result = await pool.query(
      `SELECT s.id AS student_id,
              s.first_name,
              s.last_name,
              sec.id AS section_id,
              c.course_code,
              sec.section_code,
              sec.semester,
              COUNT(a.id)::int AS absence_count
       FROM faculty_dashboard.attendance a
       JOIN faculty_dashboard.section_enrollments se
         ON se.id = a.section_enrollment_id
       JOIN student_dashboard.students s
         ON s.id = se.student_id
       JOIN faculty_dashboard.sections sec
         ON sec.id = se.section_id
       JOIN student_dashboard.courses c
         ON c.id = sec.course_id
       WHERE a.status = 'absent'
         AND s.is_active = TRUE
       GROUP BY s.id, s.first_name, s.last_name,
                sec.id, c.course_code,
                sec.section_code, sec.semester
       HAVING COUNT(a.id) >= $1
       ORDER BY absence_count DESC,
                s.last_name, s.first_name`,
      [ABSENCE_THRESHOLD]
    )

    response.json({
      threshold: ABSENCE_THRESHOLD,
      concerns: result.rows,
    })
  } catch (error) {
    next(error)
  }
})

adminRouter.get(
  '/sections/:sectionId/students',
  async (request, response, next) => {
    try {
      const result = await pool.query(
        `SELECT s.id AS student_id,
                s.first_name, s.last_name,
                s.email, s.is_active,
                m.name AS major
         FROM faculty_dashboard.section_enrollments se
         JOIN student_dashboard.students s
           ON s.id = se.student_id
         JOIN student_dashboard.majors m
           ON m.id = s.major_id
         WHERE se.section_id = $1
         ORDER BY s.last_name, s.first_name`,
        [request.sectionId]
      )

      response.json({ students: result.rows })
    } catch (error) {
      next(error)
    }
  }
)

adminRouter.get(
  '/sections/:sectionId/summary',
  async (request, response, next) => {
    try {
      const result = await pool.query(
        `SELECT se.student_id,
                s.first_name,
                s.last_name,
                COUNT(g.id)::int AS graded_count,
                CASE
                  WHEN COUNT(g.id) = 0 THEN NULL
                  ELSE ROUND(
                    100 * SUM(g.score) /
                    NULLIF(SUM(a.max_points), 0), 2
                  )::float8
                END AS current_percentage
         FROM faculty_dashboard.section_enrollments se
         JOIN student_dashboard.students s
           ON s.id = se.student_id
         LEFT JOIN faculty_dashboard.grades g
           ON g.section_enrollment_id = se.id
         LEFT JOIN faculty_dashboard.assessments a
           ON a.id = g.assessment_id
         WHERE se.section_id = $1
         GROUP BY se.student_id, s.first_name, s.last_name
         ORDER BY s.last_name, s.first_name`,
        [request.sectionId]
      )

      response.json({ summary: result.rows })
    } catch (error) {
      next(error)
    }
  }
)
