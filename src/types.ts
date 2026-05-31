export interface Worker {
  id: string
  name: string
}

export interface WorkEntry {
  id: string
  date: string
  hours: number
  workerId: string
  activity: string
  note: string
  updatedAt: string
}

export interface AppState {
  entries: WorkEntry[]
  workers: Worker[]
}

export interface GoogleSyncConfig {
  spreadsheetId: string
  spreadsheetUrl?: string
}

export interface FormDraft {
  date?: string
  hours?: string
  workerId?: string
  activity?: string
  customActivity?: string
  note?: string
  newWorkerName?: string
  filterMonth?: string
  filterWorkerId?: string
}
