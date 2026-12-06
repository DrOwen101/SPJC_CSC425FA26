export function createGradingSchemeData(database) {
  return {
    async listGradingSchemes() {
      const result = await database.query(`
        SELECT id, code, description, is_active
        FROM student_dashboard.grading_schemes
        ORDER BY code
      `)
      return result.rows
    },
  }
}