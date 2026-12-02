import axios from 'axios'

export type AdminProfile = { id: number; firstName: string; lastName: string; email: string }
export type FacultyAccount = {
    id: number; firstName: string; lastName: string; email: string
    isActive: boolean; sectionCount: number
}
export type NewFaculty = { firstName: string; lastName: string; email: string; passcode: string }
export type Course = { id: number; code: string; title: string; creditHours: number }
export type AdminSection = {
    id: number; courseCode: string; courseTitle: string; term: string
    sectionNumber: string; facultyId: number; instructorName: string; enrolledCount: number
}
export type NewSection = { courseId: number; term: string; sectionNumber: string; facultyId: number }
export type AbsenceConcern = {
    studentId: number; firstName: string; lastName: string; courseCode: string
    sectionNumber: string; term: string; instructorName: string; absences: number
}
export type SuccessRow = {
    sectionId: number; courseCode: string; term: string; sectionNumber: string
    instructorName: string; enrolled: number; graded: number
    classGpa: number | null; lowGrades: number
}

// One place for the base URL. Components only call the functions below.
const origin = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
const api = axios.create({ baseURL: `${origin}/api/admin`, timeout: 15000 })

// The session token stays in memory only, so reloading the page signs out.
let token = ''
api.interceptors.request.use((config) => {
    if (token) config.headers.Authorization = `Bearer ${token}`
    return config
})

function list<T>(data: unknown, key: string): T[] {
    const value = (data as Record<string, unknown> | null)?.[key]
    if (!Array.isArray(value)) throw new Error(`The API returned an unexpected ${key} list.`)
    return value as T[]
}

export async function adminLogin(email: string, passcode: string): Promise<AdminProfile> {
    const response = await api.post<{ token: string; admin: AdminProfile }>('/login', { email, passcode })
    token = response.data.token
    return response.data.admin
}

export async function adminLogout(): Promise<void> {
    try {
        await api.post('/logout')
    } catch {
        // Signing out locally is enough if the request fails.
    } finally {
        token = ''
    }
}

export async function listFaculty(): Promise<FacultyAccount[]> {
    const response = await api.get<unknown>('/faculty')
    return list<FacultyAccount>(response.data, 'faculty')
}
export async function createFaculty(faculty: NewFaculty): Promise<void> {
    await api.post('/faculty', faculty)
}
export async function setFacultyActive(id: number, isActive: boolean): Promise<void> {
    await api.put(`/faculty/${id}/active`, { isActive })
}

export async function listCourses(): Promise<Course[]> {
    const response = await api.get<unknown>('/courses')
    return list<Course>(response.data, 'courses')
}
export async function listAdminSections(): Promise<AdminSection[]> {
    const response = await api.get<unknown>('/sections')
    return list<AdminSection>(response.data, 'sections')
}
export async function createSection(section: NewSection): Promise<void> {
    await api.post('/sections', section)
}
export async function assignInstructor(sectionId: number, facultyId: number): Promise<void> {
    await api.put(`/sections/${sectionId}/instructor`, { facultyId })
}

export async function getAbsenceConcerns(): Promise<AbsenceConcern[]> {
    const response = await api.get<unknown>('/attendance-concerns')
    return list<AbsenceConcern>(response.data, 'concerns')
}
export async function getSuccessReport(): Promise<SuccessRow[]> {
    const response = await api.get<unknown>('/success-report')
    return list<SuccessRow>(response.data, 'report')
}

export function adminError(error: unknown): string {
    if (axios.isAxiosError(error)) {
        const data: unknown = error.response?.data
        if (typeof data === 'object' && data !== null && typeof (data as { message?: unknown }).message === 'string') {
            return (data as { message: string }).message
        }
        if (error.code === 'ECONNABORTED') return 'The request timed out. Try again.'
        return 'Unable to reach the admin service. Check that the backend is running.'
    }
    return error instanceof Error ? error.message : 'Unable to complete the admin request.'
}