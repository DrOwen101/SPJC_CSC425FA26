import axios from 'axios'

// The form sends these fields when creating or updating a student.
export type Admin = {
  adminCode: number
  adminName: string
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

function isAdmin(value: unknown): value is Admin {
  if (!isObject(value)) return false

  return Number.isInteger(value.adminCode)
    && typeof value.adminName === 'string'
    && typeof value.isActive === 'boolean'
    && typeof value.role === 'string'
}

function readAdmin(data: unknown): Admin {
  if (!isObject(data) || !isAdmin(data.admin)) {
    throw new Error('The API returned an unexpected admin record.')
  }
  return data.admin
}

export async function listAdminRecords(signal?: AbortSignal): Promise<Admin[]> {
  const response = await api.get<unknown>('/admin', { signal })
  const data = response.data

  if (!isObject(data) || !Array.isArray(data.admin) || !data.admin.every(isAdmin)) {
    throw new Error('The API returned an unexpected admin list.')
  }
  return data.admin
}

export async function getAdminRecord(id: number, signal?: AbortSignal): Promise<Admin> {
  const response = await api.get<unknown>(`/admin/${id}`, { signal })
  return readAdmin(response.data)
}

export async function createAdminRecord(admin: Admin): Promise<Admin> {
  const response = await api.post<unknown>('/admin', admin)
  return readAdmin(response.data)
}

export async function updateAdminRecord(id: number, admin: Admin): Promise<Admin> {
  const response = await api.put<unknown>(`/admin/${id}`, admin)
  return readAdmin(response.data)
}

export async function deleteAdminRecord(id: number): Promise<void> {
  await api.delete(`/admin/${id}`)
}

export function adminRecordsError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data
    if (isObject(data) && typeof data.message === 'string') {
      return data.message
    }
    if (error.code === 'ECONNABORTED') {
      return 'The request timed out. Retrieve the record before retrying a change.'
    }
    return 'Unable to reach admin records. Check that the backend is running.'
  }

  if (error instanceof Error) {
    return error.message
  }
  return 'Unable to complete the admin request.'
}