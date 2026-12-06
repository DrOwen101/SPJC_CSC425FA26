import axios from 'axios'
export type Course = {
  id:number  
  course_code: string 
  title: string 
  default_credit_hours: number
  is_active: boolean 
}

export type CourseInput={
  course_code: string 
  title: string 
  default_credit_hours: number
  is_active: boolean 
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

function isCourse(value: unknown): value is Course {
  return isObject(value)
    && typeof value.course_code === 'string'
    && typeof value.title === 'string'
    && typeof value.default_credit_hours === 'number'
    && typeof value.is_active === 'boolean'
}

function readCourse(data: unknown): Course {
  if (!isObject(data) || !isCourse(data.course)) {
    throw new Error('The API returned an unexpected course record.')
  }
  return data.course
}

export async function listCourses(signal?: AbortSignal): Promise<Course[]> {
  const response = await api.get<unknown>('/courses', { signal })
  const data = response.data

  if (!isObject(data) || !Array.isArray(data.courses) || !data.courses.every(isCourse)) {
    throw new Error('The API returned an unexpected course list.')
  }
  return data.courses
}

export async function getCourse(id: number, signal?: AbortSignal): Promise<Course> {
  const response = await api.get<unknown>(`/courses/${id}`, { signal })
  return readCourse(response.data)
}
export async function createCourse(course: CourseInput): Promise<Course>{
  const response= await api.post<unknown>('/courses',course)
  return readCourse(response.data)
}

export async function updateCourse(id: number, course:CourseInput):Promise<Course>{
  const response = await api.put<unknown>(`/courses/${id}`,course)
  return readCourse(response.data)
}

export async function deleteCourse(id:number): Promise<void>{
  await api.delete(`/courses/${id}`)
}

export function courseError(error: unknown): string {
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