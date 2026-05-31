import type { AppState, FormDraft, GoogleSyncConfig, Worker, WorkEntry } from './types'
import { newId, nowISO } from './utils'

export const STORAGE_KEY = 'opg-zdunic-evidencija'
export const GOOGLE_CONFIG_KEY = 'opg-zdunic-google'

const empty: AppState = { entries: [], workers: [] }

function workerByName(workers: Worker[], name: string): Worker {
  const trimmed = name.trim()
  const found = workers.find((w) => w.name.toLowerCase() === trimmed.toLowerCase())
  if (found) return found
  const created: Worker = { id: newId(), name: trimmed }
  workers.push(created)
  return created
}

function migrateLegacy(raw: Record<string, unknown>): AppState {
  const entriesRaw = raw.entries
  const workersRaw = raw.workers
  if (!Array.isArray(entriesRaw)) return empty

  const workers: Worker[] = []
  if (Array.isArray(workersRaw)) {
    for (const w of workersRaw) {
      if (typeof w === 'string' && w.trim()) {
        workers.push({ id: newId(), name: w.trim() })
      } else if (w && typeof w === 'object' && 'id' in w && 'name' in w) {
        const o = w as Worker
        if (o.id && o.name) workers.push({ id: o.id, name: String(o.name).trim() })
      }
    }
  }

  const entries: WorkEntry[] = []
  for (const item of entriesRaw) {
    if (!item || typeof item !== 'object') continue
    const e = item as Record<string, unknown>
    const id = typeof e.id === 'string' ? e.id : newId()
    const date = typeof e.date === 'string' ? e.date : ''
    const hours = typeof e.hours === 'number' ? e.hours : 0
    const activity = typeof e.activity === 'string' ? e.activity : ''
    const note = typeof e.note === 'string' ? e.note : ''
    const updatedAt =
      typeof e.updatedAt === 'string' ? e.updatedAt : nowISO()

    let workerId = typeof e.workerId === 'string' ? e.workerId : ''
    if (!workerId && typeof e.worker === 'string') {
      workerId = workerByName(workers, e.worker).id
    }
    if (!workerId || !date || hours <= 0) continue

    entries.push({ id, date, hours, workerId, activity, note, updatedAt })
  }

  const dedupedWorkers = new Map<string, Worker>()
  for (const w of workers) dedupedWorkers.set(w.id, w)

  return {
    entries,
    workers: [...dedupedWorkers.values()],
  }
}

function parseDraft(raw: unknown): FormDraft | null {
  if (!raw || typeof raw !== 'object') return null
  const d = raw as FormDraft
  return d
}

export function loadPersisted(): { state: AppState; draft: FormDraft | null } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { state: empty, draft: null }
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const draft = parseDraft(parsed.draft)

    if (!Array.isArray(parsed.entries)) return { state: empty, draft }

    const first = parsed.entries[0]
    if (first && typeof first === 'object' && 'workerId' in (first as object)) {
      return {
        state: {
          entries: parsed.entries as WorkEntry[],
          workers: Array.isArray(parsed.workers) ? (parsed.workers as Worker[]) : [],
        },
        draft,
      }
    }
    return { state: migrateLegacy(parsed), draft }
  } catch {
    return { state: empty, draft: null }
  }
}

export function loadState(): AppState {
  return loadPersisted().state
}

export function savePersisted(state: AppState, draft: FormDraft): void {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ ...state, draft }),
  )
}

/** @deprecated use savePersisted */
export function saveState(state: AppState): void {
  try {
    const existing = loadPersisted().draft
    savePersisted(state, existing ?? {})
  } catch {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  }
}

export function loadGoogleConfig(): GoogleSyncConfig | null {
  try {
    const raw = localStorage.getItem(GOOGLE_CONFIG_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as GoogleSyncConfig
    if (parsed?.spreadsheetId) return parsed
    return null
  } catch {
    return null
  }
}

export function saveGoogleConfig(config: GoogleSyncConfig | null): void {
  if (!config) {
    localStorage.removeItem(GOOGLE_CONFIG_KEY)
    return
  }
  localStorage.setItem(GOOGLE_CONFIG_KEY, JSON.stringify(config))
}
