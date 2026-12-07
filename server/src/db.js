import pg from 'pg'


const { Pool } = pg

export const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
})

export async function checkDatabase() {
  const result = await pool.query('SELECT NOW() AS current_time')
  return result.rows[0]
}

export async function getStudent() {
  const result = await pool.query(`
    SELECT
      student_id AS "studentID",
      first_name AS "firstName",
      last_name AS "lastName",
      COALESCE(major, '') AS "major"
    FROM students
    ORDER BY student_id
  `)
  return result.rows
}

export async function getEnrollment(studentID) {
  const result = await pool.query(`
    SELECT
      c.course_name AS "courseName"
    FROM enrollments AS e
    JOIN courses AS c ON c.course_id = e.course_id
    WHERE e.student_id = $1
    ORDER BY e.enrolled_on, c.course_name
  `, [studentID])

  return result.rows
}

export async function createStudent(student) {
  const result = await pool.query(`
    INSERT INTO students (student_id, first_name, last_name, major)
    VALUES ($1, $2, $3, $4)
    RETURNING student_id AS "studentID",
              first_name AS "firstName",
              last_name AS "lastName",
              COALESCE(major, '') AS "major"
  `, [student.studentID, student.firstName, student.lastName, student.major])

  return result.rows[0]
}

export async function updateStudent(studentID, student) {
  const result = await pool.query(`
    UPDATE students
    SET first_name = $2,
        last_name = $3,
        major = $4
    WHERE student_id = $1
    RETURNING student_id AS "studentID",
              first_name AS "firstName",
              last_name AS "lastName",
              COALESCE(major, '') AS "major"
  `, [studentID, student.firstName, student.lastName, student.major])

  return result.rows[0]
}

export async function deleteStudent(studentID) {
  const result = await pool.query(`
    DELETE FROM students
    WHERE student_id = $1
    RETURNING student_id AS "studentID"
  `, [studentID])

  return result.rows[0] ?? null
}

export async function getCourses() {
  const result = await pool.query(`
    SELECT course_id AS "courseID",
           course_name AS "title",
           course_code AS "code", 
           credits,
           subject
    FROM courses
    ORDER BY course_name
  `)
  return result.rows
}

export async function getRoster(sectionID) {
  const result = await pool.query(`
    SELECT
      s.student_id AS "studentID",
      s.first_name AS "firstName",
      s.last_name AS "lastName"
    FROM enrollments AS e
    JOIN students AS s ON s.student_id = e.student_id
    WHERE e.section_id = $1
    ORDER BY s.last_name, s.first_name
    `, [sectionID])

    return result.rows
}

export async function getProfessorSections(professorID) {
  const result = await pool.query(`
    SELECT
      cs.section_id AS "sectionID",
      cs.section,
      cs.term,
      c.course_code AS "code",
      c.course_name AS "title"
    FROM course_sections AS cs
    JOIN courses AS c ON c.course_id = cs.course_id
    WHERE cs.professor_id = $1
    ORDER BY c.course_code, cs.term, cs.section
  `, [professorID])

  return result.rows
}

export async function getAdminCourseOverview() {
  const result = await pool.query(`
    SELECT
      c.course_id AS "courseID",
      c.course_code AS code,
      c.course_name AS title,
      c.subject,
      c.credits,
      cs.section_id AS "sectionID",
      cs.section,
      cs.term,
      cs.professor_id AS "professorID",
      COUNT(DISTINCT e.student_id)::int AS "enrollmentCount"
    FROM courses AS c
    LEFT JOIN course_sections AS cs
      ON cs.course_id = c.course_id
    LEFT JOIN enrollments AS e
      ON e.section_id = cs.section_id
    GROUP BY
      c.course_id,
      c.course_code,
      c.course_name,
      c.subject,
      c.credits,
      cs.section_id,
      cs.section,
      cs.term,
      cs.professor_id
    ORDER BY c.course_code, cs.term, cs.section
  `)

  return result.rows
}

export async function getAdminAlerts() {
  const result = await pool.query(`
    SELECT
      alert_id AS "alertID",
      title,
      description,
      alert_type AS "alertType",
      audience,
      due_at AS "dueAt",
      status,
      created_at AS "createdAt"
    FROM admin_alerts
    ORDER BY
      CASE WHEN status IN ('done', 'archived') THEN 1 ELSE 0 END,
      due_at NULLS LAST,
      created_at DESC
    `)
    return result.rows
}

export async function createAdminAlert(alert, userID) {
  const result = await pool.query(`
    INSERT INTO admin_alerts
      (title, description, alert_type, audience, due_at, created_by)
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING
      alert_id AS "alertID",
      title,
      description,
      alert_type AS "alertType",
      audience,
      due_at AS "dueAt",
      status,
      created_at AS "createdAt"
    `, [
      alert.title,
      alert.description,
      alert.alertType,
      alert.audience,
      alert.dueAt,
      userID,
    ])

    return result.rows[0]
}

export async function updateAdminAlertStatus(alertID, status) {
  const result = await pool.query(`
    UPDATE admin_alerts
    SET status = $2
    WHERE alert_id = $1
    RETURNING
      alert_id AS "alertID",
      title,
      description,
      alert_type AS "alertType",
      audience,
      due_at AS "dueAt",
      status,
      created_at AS "createdAt"
    `, [alertID, status])

  return result.rows[0] ?? null
}

export async function getAdminUsers() {
  const result = await pool.query(`
    SELECT
      'Account' AS "recordType",
      u.user_id::text AS "recordID",
      u.username AS "displayName",
      u.role,
      COALESCE(NULLIF(to_json(u)->>'status', ''), 'Not tracked') AS status,
      u.professor_id::text AS "referenceID"
    FROM app_users AS u

    UNION ALL

    SELECT
      'Student record' AS "recordType",
      s.student_id::text AS "recordID",
      CONCAT_WS(' ', s.first_name, s.last_name) AS "displayName",
      'student' AS role,
      'No login account' AS status,
      s.student_id::text AS "referenceID"
    FROM students AS s

    ORDER BY role, "displayName"
    `)

    return result.rows
}