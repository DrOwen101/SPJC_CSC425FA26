import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { once } from 'node:events'
import { after, before, test } from 'node:test'
import { app } from '../src/app.js'
import { pool } from '../src/db.js'

let server
let baseURL
let originalQuery
const { students: transcripts } = JSON.parse(
  readFileSync(new URL('../src/data/transcripts.json', import.meta.url), 'utf8')
)
const expectedCourseCount = new Set(
  transcripts.flatMap((student) =>
    student.semesters.flatMap((semester) =>
      semester.courses.map((course) => course.courseCode)
    )
  )
).size

before(async () => {
  originalQuery = pool.query
  pool.query = async (query) => {
    assert.equal(
      query,
      'SELECT COUNT(*)::int AS active_students FROM student_records.students WHERE is_active = TRUE'
    )
    return { rows: [{ active_students: 4 }] }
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

test('returns only numeric campus overview counts', async () => {
  const response = await fetch(`${baseURL}/api/database/overview`)
  assert.equal(response.status, 200)

  const overview = await response.json()
  assert.deepEqual(Object.keys(overview).sort(), ['activeStudents', 'courses'])
  assert.equal(overview.activeStudents, 4)
  assert.equal(overview.courses, expectedCourseCount)
})
