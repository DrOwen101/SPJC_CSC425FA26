import assert from 'node:assert/strict'
import { once } from 'node:events'
import { after, before, test } from 'node:test'

process.env.FACULTY_USERNAME ||= 'faculty'
process.env.FACULTY_PASSWORD ||= 'password'
process.env.ADMIN_USERNAME ||= 'admin'
process.env.ADMIN_PASSWORD ||= 'admin-password'
const { app } = await import('../src/app.js')
const { pool } = await import('../src/db.js')

let server
let baseURL

async function signIn() {
  const response = await fetch(`${baseURL}/api/faculty/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      username: process.env.FACULTY_USERNAME,
      password: process.env.FACULTY_PASSWORD,
    }),
  })
  assert.equal(response.status, 200)
  return response.headers.get('set-cookie').split(';')[0]
}

async function signInAdmin() {
  const response = await fetch(`${baseURL}/api/admin/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      username: process.env.ADMIN_USERNAME,
      password: process.env.ADMIN_PASSWORD,
    }),
  })
  assert.equal(response.status, 200)
  return response.headers.get('set-cookie').split(';')[0]
}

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

test('lists exactly five students and serves consistent transcripts with correct GPA totals', async () => {
  const response = await fetch(`${baseURL}/api/students`)
  assert.equal(response.status, 200)
  const { students } = await response.json()
  assert.deepEqual(students.map((student) => student.studentID), ['1001', '1002', '1003', '1004', '1005'])
  const gradePoints = { A: 4, B: 3, C: 2, D: 1, F: 0 }

  for (const student of students) {
    const result = await fetch(`${baseURL}/api/transcripts/${student.studentID}`)
    assert.equal(result.status, 200)
    assert.match(result.headers.get('content-type'), /application\/json/)
    const transcript = await result.json()
    assert.equal(transcript.studentID, student.studentID)
    assert.equal(transcript.firstName, student.firstName)
    assert.equal(transcript.lastName, student.lastName)
    assert.equal(transcript.major, student.major)
    assert.equal(transcript.isMockData, true)
    assert.equal(transcript.semesters.length, 2)
    let totalAttempted = 0
    let totalEarned = 0
    let totalQuality = 0

    for (const semester of transcript.semesters) {
      assert.equal(semester.courses.length, 4)
      let attempted = 0
      let earned = 0
      let quality = 0
      for (const course of semester.courses) {
        assert.ok(Object.hasOwn(gradePoints, course.grade))
        attempted += course.creditHours
        earned += course.grade === 'F' ? 0 : course.creditHours
        quality += course.creditHours * gradePoints[course.grade]
      }
      assert.equal(semester.creditsAttempted, attempted)
      assert.equal(semester.creditsEarned, earned)
      assert.equal(semester.gpa, Number((quality / attempted).toFixed(2)))
      totalAttempted += attempted
      totalEarned += earned
      totalQuality += quality
    }

    assert.deepEqual(transcript.summary, {
      creditsAttempted: totalAttempted,
      creditsEarned: totalEarned,
      cumulativeGPA: Number((totalQuality / totalAttempted).toFixed(2)),
    })
    const queryResult = await fetch(`${baseURL}/api/transcripts?studentID=${student.studentID}`)
    assert.equal(queryResult.status, 200)
    assert.deepEqual(await queryResult.json(), transcript)
  }
})

test('returns JSON errors for missing, malformed, repeated, and unknown IDs', async () => {
  for (const path of ['/api/transcripts', '/api/transcripts/abc', '/api/transcripts/100', '/api/transcripts?studentID=', '/api/transcripts?studentID=1001&studentID=1002']) {
    const response = await fetch(`${baseURL}${path}`)
    assert.equal(response.status, 400, path)
    assert.equal((await response.json()).error, 'INVALID_STUDENT_ID')
  }
  const response = await fetch(`${baseURL}/api/transcripts/9999`)
  assert.equal(response.status, 404)
  assert.equal((await response.json()).error, 'STUDENT_NOT_FOUND')
})

test('supports frontend origins and preflight, including error responses', async () => {
  for (const path of ['/api/students', '/api/transcripts/1001', '/api/transcripts/9999', '/api/transcripts/invalid', '/api/status']) {
    const response = await fetch(`${baseURL}${path}`, { headers: { Origin: 'http://student-project.example' } })
    assert.equal(response.headers.get('access-control-allow-origin'), '*')
    await response.text()
  }
  const preflight = await fetch(`${baseURL}/api/transcripts/1001`, {
    method: 'OPTIONS',
    headers: { Origin: 'http://student-project.example', 'Access-Control-Request-Method': 'GET' },
  })
  assert.equal(preflight.status, 204)
  assert.match(preflight.headers.get('access-control-allow-methods'), /GET/)
})

test('mock status works without connecting to PostgreSQL and writes are not available', async () => {
  const response = await fetch(`${baseURL}/api/status`)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { status: 'ok', service: 'Mock transcript API', studentCount: 5 })
  const post = await fetch(`${baseURL}/api/transcripts/1001`, { method: 'POST' })
  assert.equal(post.status, 404)
  const root = await fetch(baseURL)
  assert.equal((await root.json()).message, 'CSC 425 API')
})

test('faculty API requires a login and supports session login and logout', async () => {
  const preflight = await fetch(`${baseURL}/api/faculty/login`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'http://localhost:5173',
      'Access-Control-Request-Method': 'POST',
    },
  })
  assert.equal(preflight.status, 204)
  assert.equal(preflight.headers.get('access-control-allow-origin'), 'http://localhost:5173')
  assert.equal(preflight.headers.get('access-control-allow-credentials'), 'true')

  const unauthorized = await fetch(`${baseURL}/api/faculty/courses`)
  assert.equal(unauthorized.status, 401)

  const invalidLogin = await fetch(`${baseURL}/api/faculty/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'faculty', password: 'wrong' }),
  })
  assert.equal(invalidLogin.status, 401)

  const cookie = await signIn()
  const currentSession = await fetch(`${baseURL}/api/faculty/session`, {
    headers: { cookie },
  })
  assert.equal(currentSession.status, 200)
  assert.deepEqual(await currentSession.json(), { authenticated: true })

  const logout = await fetch(`${baseURL}/api/faculty/logout`, {
    method: 'POST',
    headers: { cookie },
  })
  assert.equal(logout.status, 204)

  const afterLogout = await fetch(`${baseURL}/api/faculty/courses`, {
    headers: { cookie },
  })
  assert.equal(afterLogout.status, 401)
})

test('faculty routes reject malformed section IDs and grades before querying the database', async () => {
  const cookie = await signIn()
  const invalidSection = await fetch(`${baseURL}/api/faculty/courses/not-a-number/roster`, {
    headers: { cookie },
  })
  assert.equal(invalidSection.status, 400)
  assert.deepEqual(await invalidSection.json(), { error: 'Section ID must be a number.' })

  const invalidGrade = await fetch(`${baseURL}/api/faculty/courses/1/records/1/grade`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify({ grade: 'Z' }),
  })
  assert.equal(invalidGrade.status, 400)
  assert.deepEqual(await invalidGrade.json(), { error: 'Choose a valid letter grade.' })

  const invalidStudent = await fetch(`${baseURL}/api/faculty/students/not-a-number/progress`, {
    headers: { cookie },
  })
  assert.equal(invalidStudent.status, 400)
  assert.deepEqual(await invalidStudent.json(), { error: 'Student ID must be four digits.' })
})

test('admin features require admin login and support alerts and user records', async () => {
  const unauthorizedUsers = await fetch(`${baseURL}/api/admin/users`)
  assert.equal(unauthorizedUsers.status, 401)

  const unauthorizedSections = await fetch(`${baseURL}/api/admin/sections`)
  assert.equal(unauthorizedSections.status, 401)

  const unauthorizedPerformance = await fetch(`${baseURL}/api/admin/reports/performance`)
  assert.equal(unauthorizedPerformance.status, 401)

  const unauthorizedAlert = await fetch(`${baseURL}/api/admin/alerts`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ message: 'Not allowed' }),
  })
  assert.equal(unauthorizedAlert.status, 401)

  const unauthorizedLogout = await fetch(`${baseURL}/api/admin/logout`, { method: 'POST' })
  assert.equal(unauthorizedLogout.status, 401)

  const facultyCookie = await signIn()
  const facultyDenied = await fetch(`${baseURL}/api/admin/users`, {
    headers: { cookie: facultyCookie },
  })
  assert.equal(facultyDenied.status, 401)

  const wrongPassword = await fetch(`${baseURL}/api/admin/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: process.env.ADMIN_USERNAME, password: 'wrong' }),
  })
  assert.equal(wrongPassword.status, 401)

  const adminCookie = await signInAdmin()
  const sessionResponse = await fetch(`${baseURL}/api/admin/session`, {
    headers: { cookie: adminCookie },
  })
  assert.equal(sessionResponse.status, 200)
  assert.deepEqual(await sessionResponse.json(), { authenticated: true })

  const originalQuery = pool.query
  const queries = []
  pool.query = async (query, values = []) => {
    queries.push({ query, values })
    if (query.includes('FROM admin_alerts')) {
      return { rows: [{ alertId: 7, message: 'Campus closes at 3 PM', createdAt: '2026-12-06T12:00:00.000Z' }] }
    }
    if (query.includes('INSERT INTO admin_alerts')) {
      return { rows: [{ alertId: 7, message: values[0], createdAt: '2026-12-06T12:00:00.000Z' }] }
    }
    if (query.includes('FROM students')) {
      return { rows: [{ role: 'Student', userId: '1234', displayName: 'Alex Student', details: 'Computer Science' }] }
    }
    if (query.includes('INSERT INTO students')) {
      return { rows: [{ userId: values[0], displayName: `${values[1]} ${values[2]}`, details: values[3] }] }
    }
    if (query.includes('INSERT INTO faculty_members')) {
      return { rows: [{ userId: values[0], displayName: values[1] }] }
    }
    if (query.includes('FROM course_sections AS section') && query.includes('LEFT JOIN students AS student')) {
      return {
        rows: [{
          sectionId: '10',
          courseCode: 'CSC101',
          term: 'Fall 2026',
          sectionName: '001',
          studentID: '1234',
          firstName: 'Alex',
          lastName: 'Student',
          major: 'Computer Science',
        }],
      }
    }
    if (query.includes('FROM course_sections AS section') && query.includes('record.grade')) {
      return {
        rows: [
          { sectionId: '10', courseCode: 'CSC101', term: 'Fall 2026', sectionName: '001', grade: 'A', gradeCount: 2 },
          { sectionId: '10', courseCode: 'CSC101', term: 'Fall 2026', sectionName: '001', grade: 'B', gradeCount: 1 },
        ],
      }
    }
    if (query.includes('FROM course_sections AS section')) {
      return {
        rows: [{
          sectionId: '10',
          courseCode: 'CSC101',
          term: 'Fall 2026',
          sectionName: '001',
          enrollmentCount: 1,
        }],
      }
    }
    if (query.includes('DELETE FROM admin_alerts')) {
      return { rowCount: 1 }
    }
    throw new Error(`Unexpected SQL in test: ${query}`)
  }

  try {
    const usersResponse = await fetch(`${baseURL}/api/admin/users`, {
      headers: { cookie: adminCookie },
    })
    assert.equal(usersResponse.status, 200)
    assert.equal((await usersResponse.json()).users[0].userId, '1234')

    const sectionsResponse = await fetch(`${baseURL}/api/admin/sections`, {
      headers: { cookie: adminCookie },
    })
    assert.equal(sectionsResponse.status, 200)
    assert.equal((await sectionsResponse.json()).sections[0].enrollmentCount, 1)

    const invalidSection = await fetch(`${baseURL}/api/admin/sections/not-a-number/roster`, {
      headers: { cookie: adminCookie },
    })
    assert.equal(invalidSection.status, 400)

    const rosterResponse = await fetch(`${baseURL}/api/admin/sections/10/roster`, {
      headers: { cookie: adminCookie },
    })
    assert.equal(rosterResponse.status, 200)
    const roster = await rosterResponse.json()
    assert.equal(roster.section.courseCode, 'CSC101')
    assert.equal(roster.students[0].studentID, '1234')

    const performanceResponse = await fetch(`${baseURL}/api/admin/reports/performance`, {
      headers: { cookie: adminCookie },
    })
    assert.equal(performanceResponse.status, 200)
    const performance = await performanceResponse.json()
    assert.equal(performance.sections[0].gradedRecords, 3)
    assert.equal(performance.sections[0].averageGradePoints, 3.67)
    assert.equal(performance.sections[0].gradeCounts.A, 2)

    const invalidUser = await fetch(`${baseURL}/api/admin/users`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie },
      body: JSON.stringify({ role: 'Student', userId: 'bad' }),
    })
    assert.equal(invalidUser.status, 400)

    const newStudent = await fetch(`${baseURL}/api/admin/users`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie },
      body: JSON.stringify({
        role: 'Student',
        userId: '5678',
        firstName: 'Sam',
        lastName: 'Example',
        major: 'Computer Science',
      }),
    })
    assert.equal(newStudent.status, 201)
    assert.equal((await newStudent.json()).user.displayName, 'Sam Example')

    const newFaculty = await fetch(`${baseURL}/api/admin/users`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie },
      body: JSON.stringify({ role: 'Faculty', userId: 'new-faculty', displayName: 'Pat Example' }),
    })
    assert.equal(newFaculty.status, 201)

    const invalidAlert = await fetch(`${baseURL}/api/admin/alerts`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie },
      body: JSON.stringify({ message: '   ' }),
    })
    assert.equal(invalidAlert.status, 400)

    const publishedAlert = await fetch(`${baseURL}/api/admin/alerts`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie },
      body: JSON.stringify({ message: '  Campus closes at 3 PM  ' }),
    })
    assert.equal(publishedAlert.status, 201)
    assert.equal((await publishedAlert.json()).alert.message, 'Campus closes at 3 PM')

    const publicAlerts = await fetch(`${baseURL}/api/alerts`)
    assert.equal(publicAlerts.status, 200)
    assert.equal((await publicAlerts.json()).alerts[0].alertId, 7)

    const removedAlert = await fetch(`${baseURL}/api/admin/alerts/7`, {
      method: 'DELETE',
      headers: { cookie: adminCookie },
    })
    assert.equal(removedAlert.status, 204)
    assert.ok(queries.length >= 5)
  } finally {
    pool.query = originalQuery
  }

  const logout = await fetch(`${baseURL}/api/admin/logout`, {
    method: 'POST',
    headers: { cookie: adminCookie },
  })
  assert.equal(logout.status, 204)
  const afterLogout = await fetch(`${baseURL}/api/admin/users`, {
    headers: { cookie: adminCookie },
  })
  assert.equal(afterLogout.status, 401)
})
