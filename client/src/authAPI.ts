import axios from 'axios'

export type AppRole = 'student' | 'faculty' | 'admin'

export type AuthUser = {
  id: number
  email: string
  roles: AppRole[]
}

const origin = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
const api = axios.create({
  baseURL: `${origin}/api/auth`,
  timeout: 15000,
  withCredentials: true,
})

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function readUser(data: unknown): AuthUser {
  if (!isObject(data) || !isObject(data.user)
    || typeof data.user.id !== 'number'
    || typeof data.user.email !== 'string'
    || !Array.isArray(data.user.roles)
    || !data.user.roles.every((role) => role === 'student' || role === 'faculty' || role === 'admin')) {
    throw new Error('The authentication service returned an invalid user.')
  }
  return data.user as AuthUser
}

export async function login(email: string, password: string): Promise<AuthUser> {
  const response = await api.post<unknown>('/login', { email, password })
  return readUser(response.data)
}

export async function getCurrentUser(): Promise<AuthUser> {
  const response = await api.get<unknown>('/me')
  return readUser(response.data)
}

export async function logout(): Promise<void> {
  await api.post('/logout')
}

export function authError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data
    if (isObject(data) && typeof data.message === 'string') return data.message
    return 'Unable to reach the login service. Check that the backend is running.'
  }
  return error instanceof Error ? error.message : 'Login failed.'
}