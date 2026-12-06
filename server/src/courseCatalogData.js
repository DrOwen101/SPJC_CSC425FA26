const columns = `id,
  course_code,
  title,
  default_credit_hours::double precision AS default_credit_hours,
  is_active`

export function createCourseCatalogData(database) {
  return {
    async listCourses() {
      const result = await database.query(`
        SELECT ${columns}
        FROM student_dashboard.courses
        ORDER BY course_code
      `)
      return result.rows
    },

    async getCourse(id) {
      const result = await database.query(`
        SELECT ${columns}
        FROM student_dashboard.courses
        WHERE id = $1
      `, [id])
      return result.rows[0]
    },

    async createCourse(course) {
      const result = await database.query(`
        INSERT INTO student_dashboard.courses
          (course_code, title, default_credit_hours, is_active)
        VALUES ($1, $2, $3, $4)
        RETURNING id, course_code, title,
          default_credit_hours::double precision AS default_credit_hours,
          is_active
      `, [course.course_code, course.title, course.default_credit_hours, course.is_active])
      return result.rows[0]
    },

    async updateCourse(id, course) {
      const result = await database.query(`
        UPDATE student_dashboard.courses
        SET course_code = $1,
            title = $2,
            default_credit_hours = $3,
            is_active = $4,
            updated_at = clock_timestamp()
        WHERE id = $5
        RETURNING id, course_code, title,
          default_credit_hours::double precision AS default_credit_hours,
          is_active
      `, [course.course_code, course.title, course.default_credit_hours, course.is_active, id])
      return result.rows[0]
    },

    async deleteCourse(id) {
      const result = await database.query(
        'DELETE FROM student_dashboard.courses WHERE id = $1 RETURNING id',
        [id]
      )
      return result.rowCount > 0
    },
  }
}