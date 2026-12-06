import 'dotenv/config'
import { randomBytes, scryptSync } from 'node:crypto'
import { pool } from './db.js'

const email = process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase()
const password = process.env.INITIAL_ADMIN_PASSWORD

if (!email || !password || password.length < 12) {
  console.error('Set INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD (at least 12 characters) in server/.env first.')
  process.exitCode = 1
} else {
  const salt = randomBytes(16)
  const passwordHash = `scrypt$${salt.toString('hex')}$${scryptSync(password, salt, 64).toString('hex')}`
  let client
  try {
    client = await pool.connect()
    await client.query('BEGIN')
    const result = await client.query(`
      INSERT INTO student_dashboard.users
        (login_email, auth_provider, auth_subject, password_hash, is_active)
      VALUES ($1, 'local', $2, $3, true)
      ON CONFLICT (login_email) DO UPDATE SET
        auth_provider = 'local',
        auth_subject = EXCLUDED.auth_subject,
        password_hash = EXCLUDED.password_hash,
        is_active = true,
        updated_at = clock_timestamp()
      RETURNING id
    `, [email, email, passwordHash])
    await client.query(`
      INSERT INTO student_dashboard.user_roles (user_id, role_code)
      VALUES ($1, 'admin')
      ON CONFLICT (user_id, role_code) DO NOTHING
    `, [result.rows[0].id])
    await client.query('COMMIT')
    console.log('Local administrator provisioned. The password was not printed.')
  } catch (error) {
    if (client) await client.query('ROLLBACK')
    console.error('Could not provision administrator:', error.message)
    process.exitCode = 1
  } finally {
    client?.release()
    await pool.end()
  }
}