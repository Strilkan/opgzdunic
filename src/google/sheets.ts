import type { AppState, WorkEntry, Worker } from '../types'
import { nowISO, workerName } from '../utils'
import { requestGoogleToken } from './auth'

const ENTRIES_SHEET = 'Unosi'
const WORKERS_SHEET = 'Radnici'

async function sheetsFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const token = await requestGoogleToken()
  const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  })
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: { message?: string } }
    throw new Error(err.error?.message ?? `Google API greška (${res.status})`)
  }
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

export async function createSpreadsheet(): Promise<{
  spreadsheetId: string
  spreadsheetUrl: string
}> {
  const token = await requestGoogleToken()
  const res = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: { title: 'OPG Zdunić — radni sati' },
      sheets: [
        { properties: { title: ENTRIES_SHEET } },
        { properties: { title: WORKERS_SHEET } },
      ],
    }),
  })
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: { message?: string } }
    throw new Error(err.error?.message ?? 'Tablica nije kreirana.')
  }
  const data = (await res.json()) as { spreadsheetId: string; spreadsheetUrl: string }
  await writeHeaders(data.spreadsheetId)
  return data
}

async function writeHeaders(spreadsheetId: string): Promise<void> {
  await sheetsFetch(
    `/${spreadsheetId}/values:batchUpdate`,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'RAW',
        data: [
          {
            range: `${ENTRIES_SHEET}!A1:H1`,
            values: [
              ['ID', 'Datum', 'Radnik ID', 'Radnik', 'Aktivnost', 'Sati', 'Napomena', 'Ažurirano'],
            ],
          },
          {
            range: `${WORKERS_SHEET}!A1:B1`,
            values: [['ID', 'Ime']],
          },
        ],
      }),
    },
  )
}

function entriesToRows(state: AppState): string[][] {
  return state.entries.map((e) => [
    e.id,
    e.date,
    e.workerId,
    workerName(state.workers, e.workerId),
    e.activity,
    String(e.hours),
    e.note,
    e.updatedAt,
  ])
}

function workersToRows(workers: Worker[]): string[][] {
  return workers.map((w) => [w.id, w.name])
}

async function clearDataRange(
  spreadsheetId: string,
  sheet: string,
  cols: string,
): Promise<void> {
  await sheetsFetch(`/${spreadsheetId}/values/${sheet}!A2:${cols}:clear`, {
    method: 'POST',
    body: JSON.stringify({}),
  })
}

export async function pushToSheet(
  spreadsheetId: string,
  state: AppState,
): Promise<void> {
  await ensureSpreadsheetReady(spreadsheetId)
  await clearDataRange(spreadsheetId, ENTRIES_SHEET, 'H')
  await clearDataRange(spreadsheetId, WORKERS_SHEET, 'B')

  const entryRows = entriesToRows(state)
  const workerRows = workersToRows(state.workers)
  const data = []

  if (entryRows.length) {
    data.push({
      range: `${ENTRIES_SHEET}!A2`,
      values: entryRows,
    })
  }
  if (workerRows.length) {
    data.push({
      range: `${WORKERS_SHEET}!A2`,
      values: workerRows,
    })
  }

  if (data.length) {
    await sheetsFetch(`/${spreadsheetId}/values:batchUpdate`, {
      method: 'POST',
      body: JSON.stringify({ valueInputOption: 'RAW', data }),
    })
  }
}

type ValuesResponse = { values?: string[][] }

export async function pullFromSheet(spreadsheetId: string): Promise<AppState> {
  const [entriesRes, workersRes] = await Promise.all([
    sheetsFetch<ValuesResponse>(
      `/${spreadsheetId}/values/${encodeURIComponent(ENTRIES_SHEET + '!A2:H')}`,
    ),
    sheetsFetch<ValuesResponse>(
      `/${spreadsheetId}/values/${encodeURIComponent(WORKERS_SHEET + '!A2:B')}`,
    ),
  ])

  const workers: Worker[] = []
  for (const row of workersRes.values ?? []) {
    const [id, name] = row
    if (id && name?.trim()) workers.push({ id, name: name.trim() })
  }

  const entries: WorkEntry[] = []
  for (const row of entriesRes.values ?? []) {
    const [id, date, workerId, , activity, hoursStr, note, updatedAt] = row
    const hours = parseFloat(String(hoursStr ?? '').replace(',', '.'))
    if (!id || !date || !workerId || !Number.isFinite(hours)) continue
    entries.push({
      id,
      date,
      workerId,
      hours,
      activity: activity ?? '',
      note: note ?? '',
      updatedAt: updatedAt || nowISO(),
    })
    if (!workers.some((w) => w.id === workerId) && row[3]) {
      workers.push({ id: workerId, name: row[3].trim() })
    }
  }

  return { entries, workers }
}

export async function ensureSpreadsheetReady(spreadsheetId: string): Promise<void> {
  const meta = await sheetsFetch<{ sheets?: { properties?: { title?: string } }[] }>(
    `/${spreadsheetId}?fields=sheets.properties.title`,
  )
  const titles = new Set(meta.sheets?.map((s) => s.properties?.title) ?? [])
  const requests = []
  if (!titles.has(ENTRIES_SHEET)) {
    requests.push({ addSheet: { properties: { title: ENTRIES_SHEET } } })
  }
  if (!titles.has(WORKERS_SHEET)) {
    requests.push({ addSheet: { properties: { title: WORKERS_SHEET } } })
  }
  if (requests.length) {
    await sheetsFetch(`/${spreadsheetId}:batchUpdate`, {
      method: 'POST',
      body: JSON.stringify({ requests }),
    })
  }
  await writeHeaders(spreadsheetId)
}

export async function testSpreadsheetAccess(spreadsheetId: string): Promise<void> {
  await ensureSpreadsheetReady(spreadsheetId)
}
