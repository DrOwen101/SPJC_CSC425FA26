export function createFaculty(database) {
  return {
    async listFaculty() {
      const result = await database.query(`
        SELECT id,
          employee_number,
          first_name,
          last_name,
          email,
          is_active
        FROM student_dashboard.faculty
        ORDER BY id
      `)
      return result.rows
    },

    async getFaculty(id) {
      const result = await database.query(
        `SELECT id,
          employee_number,
          first_name,
          last_name,
          email,
          is_active
         FROM student_dashboard.faculty
         WHERE id = $1`,
        [id]
      )
      return result.rows[0]
    },

    async createFaculty(faculty) {
      const result = await database.query(`
        INSERT INTO student_dashboard.faculty
          (employee_number, first_name, last_name, email, is_active)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id, employee_number, first_name, last_name, email, is_active
      `, [faculty.employee_number, faculty.first_name, faculty.last_name, faculty.email, faculty.is_active])
      return result.rows[0]
    },

    async updateFaculty(id, faculty) {
      const result = await database.query(`
        UPDATE student_dashboard.faculty
        SET employee_number = $1,
            first_name = $2,
            last_name = $3,
            email = $4,
            is_active = $5,
            updated_at = clock_timestamp()
        WHERE id = $6
        RETURNING id, employee_number, first_name, last_name, email, is_active
      `, [faculty.employee_number, faculty.first_name, faculty.last_name, faculty.email, faculty.is_active, id])
      return result.rows[0]
    },

    async deleteFaculty(id) {
      const result = await database.query(
        'DELETE FROM student_dashboard.faculty WHERE id = $1 RETURNING id',
        [id]
      )
      return result.rowCount > 0
    }
  }
}
