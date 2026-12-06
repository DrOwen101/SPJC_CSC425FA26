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
  const result = await pool.query(
    'SELECT NOW() AS current_time, EXISTS (SELECT 1 FROM student_records.students LIMIT 1) AS student_records_available'
  )
  return result.rows[0]
}

