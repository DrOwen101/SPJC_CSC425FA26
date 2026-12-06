import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import express from 'express'
import { pool } from './db.js'

const scrypt = promisify(scryptCallback)
const COOKIE_NAME = 'spjc_session'
const SESSION_TTL_MS = 8 * 60 * 60 * 1000

function invalid(message) {
  return Object.assign(new Error(message), { status: 400 })
}

function getSessionToken(request) {
  const cookieHeader = request.headers.cookie
  if (!cookieHeader) return null
  const cookie = cookieHeader.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE_NAME}=`))
  return cookie ? cookie.slice(COOKIE_NAME.length + 1) : null
}

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex')
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_MS,
  }
}

async function passwordMatches(password, storedHash) {
  const [algorithm, saltHex, expectedHex] = String(storedHash || '').split('$')
  if (algorithm !== 'scrypt' || !saltHex || !/^[a-f0-9]{128}$/i.test(expectedHex || '')) return false

  const expected = Buffer.from(expectedHex, 'hex')
  const actual = await scrypt(password, Buffer.from(saltHex, 'hex'), expected.length)
  return timingSafeEqual(expected, actual)
}

export function requireAuthenticated(database = pool) {
  return async (request, response, next) => {
    const token = getSessionToken(request)
    if (!token) return response.status(401).json({ error: 'AUTH_REQUIRED', message: 'Please log in.' })

    const result = await database.query(`
      SELECT u.id, u.login_email,
        COALESCE(array_agg(ur.role_code) FILTER (WHERE ur.role_code IS NOT NULL), ARRAY[]::varchar[]) AS roles
      FROM student_dashboard.user_sessions AS s
      JOIN student_dashboard.users AS u ON u.id = s.user_id
      LEFT JOIN student_dashboard.user_roles AS ur ON ur.user_id = u.id
      WHERE s.token_hash = $1
        AND s.expires_at > now()
        AND u.is_active = true
      GROUP BY u.id, u.login_email
    `, [hashToken(token)])

    if (!result.rows[0]) {
      response.clearCookie(COOKIE_NAME, cookieOptions())
      return response.status(401).json({ error: 'AUTH_REQUIRED', message: 'Please log in again.' })
    }

    request.auth = {
      id: result.rows[0].id,
      email: result.rows[0].login_email,
      roles: result.rows[0].roles,
    }
    next()
  }
}

export function requireRole(...allowedRoles) {
  return (request, response, next) => {
    if (!request.auth) return response.status(401).json({ error: 'AUTH_REQUIRED', message: 'Please log in.' })
    if (!allowedRoles.some((role) => request.auth.roles.includes(role))) {
      return response.status(403).json({ error: 'FORBIDDEN', message: 'You do not have permission to perform this action.' })
    }
    next()
  }
}

export function createAuthRouter(database = pool) {
  const router = express.Router()

  router.post('/login', async (request, response) => {
    const email = typeof request.body?.email === 'string' ? request.body.email.trim().toLowerCase() : ''
    const password = typeof request.body?.password === 'string' ? request.body.password : ''
    if (!email || !password || email.length > 254 || password.length > 1024) throw invalid('Enter your email and password.')

    const accountResult = await database.query(`
      SELECT id, login_email, password_hash
      FROM student_dashboard.users
      WHERE login_email = $1 AND auth_provider = 'local' AND is_active = true
    `, [email])
    const account = accountResult.rows[0]
    if (!account || !await passwordMatches(password, account.password_hash)) {
      return response.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.' })
    }

    const rolesResult = await database.query(
      'SELECT role_code FROM student_dashboard.user_roles WHERE user_id = $1 ORDER BY role_code',
      [account.id]
    )
    const roles = rolesResult.rows.map((row) => row.role_code)
    if (roles.length === 0) return response.status(403).json({ error: 'NO_ROLE', message: 'This account has no assigned application role.' })

    const token = randomBytes(32).toString('base64url')
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS)
    await database.query('DELETE FROM student_dashboard.user_sessions WHERE expires_at <= now()')
    await database.query(
      'INSERT INTO student_dashboard.user_sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)',
      [hashToken(token), account.id, expiresAt]
    )
    response.cookie(COOKIE_NAME, token, cookieOptions())
    response.json({ user: { id: account.id, email: account.login_email, roles } })
  })

  router.get('/me', requireAuthenticated(database), (request, response) => {
    response.json({ user: request.auth })
  })

  router.post('/logout', async (request, response) => {
    const token = getSessionToken(request)
    if (token) await database.query('DELETE FROM student_dashboard.user_sessions WHERE token_hash = $1', [hashToken(token)])
    response.clearCookie(COOKIE_NAME, cookieOptions())
    response.status(204).end()
  })

  router.use((error, _request, response, _next) => {
    if (error.status === 400) return response.status(400).json({ error: 'INVALID_INPUT', message: error.message })
    console.error('Authentication request failed:', error.code || error.name)
    response.status(503).json({ error: 'AUTH_UNAVAILABLE', message: 'Login is temporarily unavailable.' })
  })

  return router
}