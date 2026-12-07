import axios from 'axios'

const adminApi = axios.create({
  baseURL: 'http://localhost:3000/api/admin',
  timeout: 10000,
  withCredentials: true,
})

// Admin dashboard summary type
export interface AdminSummary {
  total_students: number
  total_courses: number
  total_enrollments: number
  total_advising_notes: number
}

// Student record type
export interface AdminStudent {
  student_id: number
  first_name: string
  last_name: string
  email: string
}

// Course record type
export interface AdminCourse {
  course_code: string
  student_count: number
}

// Academic report type
export interface AdminReport {
  course_code: string
  total_enrollments: number
  graded_enrollments: number
  grade_a: number
  grade_b: number
  grade_c: number
  grade_d: number
  grade_f: number
}

// Admin login
export async function loginAdmin(token: string) {
  const response = await adminApi.post('/login', { token })
  return response.data
}

// Check existing Admin session
export async function checkAdminSession(): Promise<boolean> {
  try {
    const response = await adminApi.get('/session')
    return response.data.authenticated === true
  } catch {
    return false
  }
}

// Admin logout
export async function logoutAdmin() {
  const response = await adminApi.post('/logout')
  return response.data
}

// Retrieve dashboard statistics
export async function getAdminSummary(): Promise<AdminSummary> {
  const response = await adminApi.get('/summary')
  return response.data
}

// Retrieve students
export async function getAdminStudents(): Promise<AdminStudent[]> {
  const response = await adminApi.get('/students')
  return response.data.students
}

// Retrieve courses
export async function getAdminCourses(): Promise<AdminCourse[]> {
  const response = await adminApi.get('/courses')
  return response.data.courses
}

// Retrieve academic reports
export async function getAdminReports(): Promise<AdminReport[]> {
  const response = await adminApi.get('/reports')
  return response.data.reports
}

// Check backend and database health
export async function getAdminSystemHealth() {
  const response = await axios.get(
    'http://localhost:3000/api/health',
    { timeout: 10000 }
  )

  return response.data
}