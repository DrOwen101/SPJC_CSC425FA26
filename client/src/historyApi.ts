import axios from 'axios'

const defaultApiBaseUrl = import.meta.env.VITE_API_BASE_URL
  || `${window.location.protocol}//${window.location.hostname}:3000`

export type HistoryEntry = {
  timestamp: string
  message: string
}

export const HISTORY_UPDATED_EVENT = 'history-updated'

function isHistoryEntry(value: unknown): value is HistoryEntry {
  return typeof value === 'object'
    && value !== null
    && 'timestamp' in value
    && typeof value.timestamp === 'string'
    && Number.isFinite(Date.parse(value.timestamp))
    && 'message' in value
    && typeof value.message === 'string'
}

function isHistoryResponse(value: unknown): value is { entries: HistoryEntry[] } {
  return typeof value === 'object'
    && value !== null
    && 'entries' in value
    && Array.isArray(value.entries)
    && value.entries.every(isHistoryEntry)
}

export async function getHistory(signal?: AbortSignal): Promise<HistoryEntry[]> {
  const response = await axios.get<unknown>(
    `${defaultApiBaseUrl.replace(/\/$/, '')}/api/history`,
    { signal, timeout: 15000 },
  )
  if (!isHistoryResponse(response.data)) {
    throw new Error('The history service returned unexpected data.')
  }

  return response.data.entries
}

export async function updateHistory(message: string): Promise<HistoryEntry> {
  const normalizedMessage = message.trim()
  if (!normalizedMessage || normalizedMessage.length > 280) {
    throw new Error('History messages must contain 1-280 characters.')
  }

  const response = await axios.post<unknown>(
    `${defaultApiBaseUrl.replace(/\/$/, '')}/api/history`,
    { message: normalizedMessage },
    { timeout: 15000 },
  )
  if (!isHistoryEntry(response.data)) {
    throw new Error('The history service returned unexpected data.')
  }

  window.dispatchEvent(new Event(HISTORY_UPDATED_EVENT))
  return response.data
}
