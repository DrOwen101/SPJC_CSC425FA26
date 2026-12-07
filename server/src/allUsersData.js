const columns = `u.name, u.isactive AS "isActive", u.role`

const table = 'public.all_users u'

export function createUsersRecordsData(database) {
  return {
    async listUsers() {
      const result = await database.query(
        `SELECT ${columns} FROM ${table} ORDER BY u.role`,
      )
      return result.rows
    },
    async getUser(id) {
      const result = await database.query(
        `SELECT ${columns} FROM ${table} WHERE c.name = $1`,
        [id],
      )
      return result.rows[0]
    },
    async createUser(course) {
      const result = await database.query(
        `INSERT INTO public.all_users
          (name, isactive AS "isActive")
        VALUES ($1, $2, $3)
        RETURNING name, isactive AS "isActive", role`,
        [user.name, user.isActive, user.role],
      )
      return result.rows[0]
    },
    async updateUser(id, user) {
      const result = await database.query(
        `UPDATE public.all_users
        SET name = $1, isactive = $2, role = $3
        WHERE name = $4
        RETURNING name, isactive AS "isActive", role`,
        [user.name, user.isActive, user.role],
      )
      return result.rows[0]
    },
    async deleteCourse(id) {
      const result = await database.query(
        'DELETE FROM public.all_users WHERE name = $1 RETURNING name',
        [id],
      )
      return result.rowCount > 0
    },
  }
}
