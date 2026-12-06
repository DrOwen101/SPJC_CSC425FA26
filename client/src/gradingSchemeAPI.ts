import axios from 'axios'

export type GradingScheme ={
    id: number
    code: string
    description: string
    is_active: boolean
}

export type GradingSchemeInput ={
    code: string
    description: string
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

function isGradingScheme(value: unknown): value is GradingScheme{
    return isObject(value)
        && typeof value.id === 'number'
        && typeof value.code === 'string'
        && typeof value.description === 'string'
        && typeof value.is_active === 'boolean'
}

function readGradingScheme(data: unknown): GradingScheme{
   if (!isObject(data) || !isGradingScheme(data.gradingScheme)) {
    throw new Error('The API returned an unexpected course section record.')
  }
  return data.gradingScheme 
}

export async function listGradingSchemes(signal?: AbortSignal): Promise<GradingScheme[]>{
    const response = await api.get<unknown>('/grading_schemes', { signal })
    const data = response.data

    if (!isObject(data) || !Array.isArray(data.gradingSchemes) || !data.gradingSchemes.every(isGradingScheme)) {
        throw new Error('The API returned an unexpected grading scheme list.')
    }
    return data.gradingSchemes
}

export async function getGradingScheme(id: number, signal?: AbortSignal): Promise<GradingScheme> {
  const response = await api.get<unknown>(`/grading_schemes/${id}`, { signal })
  return readGradingScheme(response.data)
}

export async function createCourseSection(gradingScheme: GradingSchemeInput): Promise<GradingScheme>{
  const response= await api.post<unknown>('/grading_schemes',gradingScheme)
  return readGradingScheme(response.data)
}

export async function updateCourseSection(id: number, gradingScheme:GradingSchemeInput):Promise<GradingScheme>{
  const response = await api.put<unknown>(`/grading_schemes/${id}`,gradingScheme)
  return readGradingScheme(response.data)
}

export async function deleteCourseSection(id:number): Promise<void>{
  await api.delete(`/grading_schemes/${id}`)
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
  return 'Unable to complete the grading scheme request.'
}