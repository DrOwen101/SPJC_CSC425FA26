import assert from 'node:assert/strict'
import { once } from 'node:events'
import { after, before, test } from 'node:test'
import { app } from '../src/app.js'
import { requireRole } from '../src/auth.js'

let server
let baseURL

before(async () => {
  server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  baseURL = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  if (server?.listening) {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  }
})

test('dashboard APIs require an authenticated session', async () => {
  for (const [path, method] of [
    ['/api/auth/me', 'GET'],
    ['/api/dashboard/courses', 'GET'],
    ['/api/dashboard/faculty', 'GET'],
    ['/api/dashboard/students', 'POST'],
  ]) {
    const response = await fetch(`${baseURL}${path}`, { method })
    assert.equal(response.status, 401, `${method} ${path}`)
    assert.equal((await response.json()).error, 'AUTH_REQUIRED')
  }
})

test('login rejects an empty credential payload and logout is safe without a session', async () => {
  const login = await fetch(`${baseURL}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{}',
  })
  assert.equal(login.status, 400)
  assert.equal((await login.json()).error, 'INVALID_INPUT')

  const logout = await fetch(`${baseURL}/api/auth/logout`, { method: 'POST' })
  assert.equal(logout.status, 204)
})

test('admin role middleware rejects non-admin users and permits admins', () => {
  const requireAdmin = requireRole('admin')

  for (const [roles, expectedStatus, expectedNext] of [
    [['student'], 403, false],
    [['faculty'], 403, false],
    [['admin'], undefined, true],
  ]) {
    let status
    let body
    let nextCalled = false
    const response = {
      status(code) { status = code; return this },
      json(value) { body = value; return this },
    }

    requireAdmin({ auth: { id: 1, email: 'test@example.test', roles } }, response, () => { nextCalled = true })
    assert.equal(status, expectedStatus)
    assert.equal(nextCalled, expectedNext)
    if (!expectedNext) assert.equal(body.error, 'FORBIDDEN')
  }
})

test('CORS only grants the configured frontend origin', async () => {
  const allowed = await fetch(`${baseURL}/api/dashboard/courses`, {
    headers: { Origin: 'http://localhost:5173' },
  })
  assert.equal(allowed.headers.get('access-control-allow-origin'), 'http://localhost:5173')
  assert.equal(allowed.status, 401)

  const denied = await fetch(`${baseURL}/api/dashboard/courses`, {
    headers: { Origin: 'http://untrusted.example' },
  })
  assert.equal(denied.headers.get('access-control-allow-origin'), 'http://localhost:5173')
})