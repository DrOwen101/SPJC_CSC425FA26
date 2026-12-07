import { api } from './apiClient'
import type { RosterEntry, Section } from './facultyApi'

// Lab 13: admin-only requests. The shared Axios client sends the sign-in
// token, and the server checks for an admin account on every route.

export type AdminUser = {
  id: number
  loginEmail: string
  role: 'student' | 'faculty' | 'admin'
  isActive: boolean
  name: string
  activeSessions: number
}

export type AdminSection = Section & {
  instructorId: number
  instructorName: string
  capacity: number
}

export type FacultyOption = { id: number; employeeNumber: string; name: string }

export type StudentOption = { id: number; name: string; email: string; majorName: string }

export type ReportSection = {
  id: number
  courseCode: string
  title: string
  sectionNumber: string
  termCode: string
  instructorName: string
  capacity: number
  studentCount: number
  grades: string[]
}

// GET /api/admin/users → 200 { users }
export async function listUsers() {
  const response = await api.get<{ users: AdminUser[] }>('/api/admin/users')
  return response.data.users
}

// PATCH /api/admin/users/:userId/status → 200 { user, endedSessions }
// Setting the same status twice gives the same result, so a retry is safe.
export async function setUserActive(userId: number, isActive: boolean) {
  const response = await api.patch<{ user: Pick<AdminUser, 'id' | 'loginEmail' | 'role' | 'isActive'>; endedSessions: number }>(
    `/api/admin/users/${userId}/status`, { isActive })
  return response.data
}

// GET /api/admin/faculty → 200 { faculty }
export async function listFaculty() {
  const response = await api.get<{ faculty: FacultyOption[] }>('/api/admin/faculty')
  return response.data.faculty
}

// GET /api/admin/sections → 200 { sections } for every instructor
export async function listAllSections() {
  const response = await api.get<{ sections: AdminSection[] }>('/api/admin/sections')
  return response.data.sections
}

// PUT /api/admin/sections/:sectionId → 200 { section }, 409 if capacity is below enrollment
export async function updateSection(sectionId: number, instructorId: number, capacity: number) {
  const response = await api.put<{ section: Pick<AdminSection, 'id' | 'instructorId' | 'capacity'> }>(
    `/api/admin/sections/${sectionId}`, { instructorId, capacity })
  return response.data.section
}

// GET /api/admin/sections/:sectionId/roster → 200 { roster } for any section
export async function getAnyRoster(sectionId: number) {
  const response = await api.get<{ roster: RosterEntry[] }>(`/api/admin/sections/${sectionId}/roster`)
  return response.data.roster
}

// GET /api/admin/students → 200 { students } (active students only)
export async function listActiveStudents() {
  const response = await api.get<{ students: StudentOption[] }>('/api/admin/students')
  return response.data.students
}

// POST /api/admin/sections/:sectionId/enrollments → 201 added, 200 already enrolled
export async function enrollStudent(sectionId: number, studentId: number) {
  const response = await api.post<{ created: boolean }>(`/api/admin/sections/${sectionId}/enrollments`, { studentId })
  return response.data.created
}

// DELETE /api/admin/sections/:sectionId/enrollments/:enrollmentId → 204, 409 if a grade is posted
export async function removeEnrollment(sectionId: number, enrollmentId: number) {
  await api.delete(`/api/admin/sections/${sectionId}/enrollments/${enrollmentId}`)
}

// GET /api/admin/reports/enrollment → 200 { sections } with posted grades
export async function getEnrollmentReport() {
  const response = await api.get<{ sections: ReportSection[] }>('/api/admin/reports/enrollment')
  return response.data.sections
}
