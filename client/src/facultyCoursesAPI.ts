import axios from 'axios'

// These fields match GET /api/students in server/src/academicRoutes.js. The directory
// response does not include the semester/GPA fields from the transcript route.
export type Course = {
  courseTitle: string
  sectionNumber: string
  instructor: string
  enrollment: number
  seats: number
  courseMaterials: string
}

// A saved student also has an ID, major name, and database timestamps.
export type CourseRecord = Course & {
  crn: number
  courseTitle: string
  sectionNumber: string
  instructor: string
  enrollment: number
  seats: number
  courseMaterials: string
}

export type CoursesResponse = { courses: Course[] }

// Use the Vite proxy locally, or a configured API origin when deployed.
const origin = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
const api = axios.create({
  baseURL: `${origin}/api/dashboard`,
  timeout: 15000,
})

// These checks validate actual JSON. TypeScript types alone cannot validate
// data received over the network. "value is ..." tells TypeScript what we checked.
function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export async function listCourseRecords(signal?: AbortSignal): Promise<CourseRecord[]> {
  const response = await api.get<unknown>('/courses', { signal })
  const data = response.data

  if (!isObject(data) || !Array.isArray(data.courses) || !data.courses.every(isCourse)) {
    throw new Error('The API returned an unexpected course list.')
  }
  return data.courses
}

// Ignore capitalization and leading/trailing spaces, but require a full name.
export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase()
}

// Accept unknown network data only after checking the envelope and each record.
// An empty courses array is valid and will produce a normal no-match result.
export function isCoursesResponse(value: unknown): value is CoursesResponse {
  if (typeof value !== 'object' || value === null || !('courses' in value)) return false
  return Array.isArray(value.courses) && value.courses.every((course: unknown) =>
    typeof course === 'object' && course !== null
    && 'courseTitle' in course && typeof course.courseTitle === 'string'
    && 'sectionNumber' in course && typeof course.sectionNumber === 'string'
    && 'instructor' in course && typeof course.instructor === 'string'
    && 'enrollment' in course && typeof course.enrollment === 'number'
    && 'seats' in course && typeof course.seats === 'number'
    && 'courseMaterials' in course && typeof course.courseMaterials === 'string',
  )
}

function isCourse(value: unknown): value is CourseRecord {
  if (!isObject(value)) return false

  return Number.isInteger(value.crn)
    && typeof value.courseTitle === 'string'
    && typeof value.sectionNumber === 'string'
    && typeof value.instructor === 'string'
    && typeof value.enrollment === 'number'
    && typeof value.seats === 'number'
    && typeof value.courseMaterials === 'string'
}

function readCourse(data: unknown): CourseRecord {
  if (!isObject(data) || !isCourse(data.course)) {
    throw new Error('The API returned an unexpected course record.')
  }
  return data.course
}

export async function getCourseRecord(id: number, signal?: AbortSignal): Promise<CourseRecord> {
  const response = await api.get<unknown>(`/courses/${id}`, { signal })
  return readCourse(response.data)
}

export async function createCourseRecord(course: Course): Promise<CourseRecord> {
  const response = await api.post<unknown>('/courses', course)
  return readCourse(response.data)
}

export async function updateCourseRecord(id: number, course: Course): Promise<CourseRecord> {
  const response = await api.put<unknown>(`/courses/${id}`, course)
  return readCourse(response.data)
}

export async function deleteCourseRecord(id: number): Promise<void> {
  await api.delete(`/courses/${id}`)
}

export function courseRecordsError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data
    if (isObject(data) && typeof data.message === 'string') {
      return data.message
    }
    if (error.code === 'ECONNABORTED') {
      return 'The request timed out. Retrieve the record before retrying a change.'
    }
    return 'Unable to reach course records. Check that the backend is running.'
  }

  if (error instanceof Error) {
    return error.message
  }
  return 'Unable to complete the course request.'
}