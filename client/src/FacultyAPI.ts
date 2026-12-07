import axios from 'axios'

// The form sends these fields when creating or updating a student.
export type Faculty = {
  instructor: string
  courses: number[]
  isActive: boolean
  role: string
}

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

function isFaculty(value: unknown): value is Faculty {
  if (!isObject(value)) return false

  return Number.isInteger(value.courses)
    && typeof value.instructor === 'string'
    && typeof value.isActive === 'boolean'
    && typeof value.role === 'string'
}

function readFaculty(data: unknown): Faculty {
  if (!isObject(data) || !isFaculty(data.faculty)) {
    throw new Error('The API returned an unexpected faculty record.')
  }
  return data.faculty
}

export async function listFacultyRecords(signal?: AbortSignal): Promise<Faculty[]> {
  const response = await api.get<unknown>('/faculty', { signal })
  const data = response.data

  if (!isObject(data) || !Array.isArray(data.faculty) || !data.faculty.every(isFaculty)) {
    throw new Error('The API returned an unexpected faculty list.')
  }
  return data.faculty
}

export async function getFacultyRecord(id: number, signal?: AbortSignal): Promise<Faculty> {
  const response = await api.get<unknown>(`/faculty/${id}`, { signal })
  return readFaculty(response.data)
}

export async function createFacultyRecord(faculty: Faculty): Promise<Faculty> {
  const response = await api.post<unknown>('/faculty', faculty)
  return readFaculty(response.data)
}

export async function updateFacultyRecord(id: number, faculty: Faculty): Promise<Faculty> {
  const response = await api.put<unknown>(`/admin/${id}`, faculty)
  return readFaculty(response.data)
}

export async function deleteFacultyRecord(id: number): Promise<void> {
  await api.delete(`/faculty/${id}`)
}

export function facultyRecordsError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data
    if (isObject(data) && typeof data.message === 'string') {
      return data.message
    }
    if (error.code === 'ECONNABORTED') {
      return 'The request timed out. Retrieve the record before retrying a change.'
    }
    return 'Unable to reach faculty records. Check that the backend is running.'
  }

  if (error instanceof Error) {
    return error.message
  }
  return 'Unable to complete the faculty request.'
}