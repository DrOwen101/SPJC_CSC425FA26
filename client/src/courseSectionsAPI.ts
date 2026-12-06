import axios from 'axios'
export type CourseSection = {
    id: number
    course_id: number 
    term_id: number 
    section_number: string
    instructor_id: number 
    grading_scheme_id: number 
    course_code_snapshot: string
    title_snapshot: string
  credit_hours: number
    capacity: number 
    delivery_mode: string
}

export type CourseSectionInput={
  course_id: number 
  term_id: number 
  section_number: string
  instructor_id: number 
  grading_scheme_id: number 
  course_code_snapshot: string
  title_snapshot: string
  credit_hours: number
  capacity: number 
  delivery_mode: string
}

const origin = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
const api = axios.create({
  baseURL: `${origin}/api/dashboard`,
  timeout: 15000,
  withCredentials: true,
})

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isCourseSection(value: unknown): value is CourseSection
 {
  return isObject(value)
    && typeof value.id === 'number'
    && typeof value.course_id === 'number'
    && typeof value.term_id === 'number'
    && typeof value.section_number === 'string'
    && typeof value.instructor_id === 'number'
    && typeof value.grading_scheme_id === 'number'
    && typeof value.course_code_snapshot === 'string'
    && typeof value.title_snapshot === 'string'
    && typeof value.credit_hours === 'number'
    && typeof value.capacity === 'number'
    && typeof value.delivery_mode === 'string'
}

function readCourseSection(data: unknown): CourseSection {
  if (!isObject(data) || !isCourseSection(data.course)) {
    throw new Error('The API returned an unexpected course section record.')
  }
  return data.course
}

export async function listCourseSections(signal?: AbortSignal): Promise<CourseSection[]> {
  const response = await api.get<unknown>('/course_sections', { signal })
  const data = response.data

  if (!isObject(data) || !Array.isArray(data.courses) || !data.courses.every(isCourseSection)) {
    throw new Error('The API returned an unexpected course list.')
  }
  return data.courses
}

export async function getCourseSection(id: number, signal?: AbortSignal): Promise<CourseSection> {
  const response = await api.get<unknown>(`/course_sections/${id}`, { signal })
  return readCourseSection(response.data)
}
export async function createCourseSection(course: CourseSectionInput): Promise<CourseSection>{
  const response= await api.post<unknown>('/course_sections',course)
  return readCourseSection(response.data)
}

export async function updateCourseSection(id: number, course:CourseSectionInput):Promise<CourseSection>{
  const response = await api.put<unknown>(`/course_sections/${id}`,course)
  return readCourseSection(response.data)
}

export async function deleteCourseSection(id:number): Promise<void>{
  await api.delete(`/course_sections/${id}`)
}

export function courseSectionError(error: unknown): string {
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