import axios from 'axios'

// The form sends these fields when creating or updating a student.
export type AllUsers = {
  name: string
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

function isUser(value: unknown): value is AllUsers {
  if (!isObject(value)) return false

  return typeof value.name === 'string'
    && typeof value.isActive === 'boolean'
    && typeof value.role === 'string'
}

function readUser(data: unknown): AllUsers {
  if (!isObject(data) || !isUser(data.users)) {
    throw new Error('The API returned an unexpected user record.')
  }
  return data.users
}

export async function listUserRecords(signal?: AbortSignal): Promise<AllUsers[]> {
  const response = await api.get<unknown>('/all_users', { signal })
  const data = response.data

  if (!isObject(data) || !Array.isArray(data.users) || !data.users.every(isUser)) {
    throw new Error('The API returned an unexpected user list.')
  }
  return data.users
}

export async function getUserRecord(id: number, signal?: AbortSignal): Promise<AllUsers> {
  const response = await api.get<unknown>(`/all_users/${id}`, { signal })
  return readUser(response.data)
}

export async function createUserRecord(user: AllUsers): Promise<AllUsers> {
  const response = await api.post<unknown>('/all_users', user)
  return readUser(response.data)
}

export async function updateUserRecord(id: number, user: AllUsers): Promise<AllUsers> {
  const response = await api.put<unknown>(`/admin/${id}`, user)
  return readUser(response.data)
}

export async function deleteUserRecord(id: number): Promise<void> {
  await api.delete(`/all_users/${id}`)
}

export function userRecordsError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data
    if (isObject(data) && typeof data.message === 'string') {
      return data.message
    }
    if (error.code === 'ECONNABORTED') {
      return 'The request timed out. Retrieve the record before retrying a change.'
    }
    return 'Unable to reach user records. Check that the backend is running.'
  }

  if (error instanceof Error) {
    return error.message
  }
  return 'Unable to complete the user request.'
}