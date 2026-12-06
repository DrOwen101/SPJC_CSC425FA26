import assert from 'node:assert/strict'
import { once } from 'node:events'
import { after, before, test } from 'node:test'
import { app } from '../src/app.js'
import { pool } from '../src/db.js'

let server
let baseURL
let originalQuery
let shouldFailHealthCheck = false

before(async () => {
  originalQuery = pool.query
  pool.query = async (query) => {
    assert.equal(
      query,
      'SELECT NOW() AS current_time, EXISTS (SELECT 1 FROM student_records.students LIMIT 1) AS student_records_available'
    )
    if (shouldFailHealthCheck) throw new Error('database unavailable')
    return { rows: [{ current_time: '2026-12-04T16:00:00.000Z' }] }
  }

  server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  baseURL = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  pool.query = originalQuery
  if (server?.listening) {
    await new Promise((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve())
    )
  }
})

test('reports the student_records database as connected when its table can be queried', async () => {
  const response = await fetch(`${baseURL}/api/health`)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), {
    status: 'ok',
    database: 'connected',
    timestamp: '2026-12-04T16:00:00.000Z',
  })
})

test('reports a database connection failure with an error response', async () => {
  shouldFailHealthCheck = true
  const response = await fetch(`${baseURL}/api/health`)
  assert.equal(response.status, 503)
  assert.deepEqual(await response.json(), {
    status: 'error',
    database: 'disconnected',
    message: 'database unavailable',
  })
})
