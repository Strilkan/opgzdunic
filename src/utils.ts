import type { AppState, Worker, WorkEntry } from './types'

export const ACTIVITIES = [
  'Berba / žetva',
  'Oranje / sjetva',
  'Stoka',
  'Voćnjak / vinograd',
  'Mehanizacija',
  'Održavanje',
  'Administracija',
  'Ostalo',
] as const

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10)
}

export function nowISO(): string {
  return new Date().toISOString()
}

export function monthKey(date: string): string {
  return date.slice(0, 7)
}

export function formatDateHR(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${d}.${m}.${y}.`
}

export function formatHours(n: number): string {
  const h = Math.floor(n)
  const m = Math.round((n - h) * 60)
  if (m === 0) return `${h} h`
  return `${h} h ${m} min`
}

export function sumHours(entries: WorkEntry[]): number {
  return entries.reduce((s, e) => s + e.hours, 0)
}

export function newId(): string {
  return crypto.randomUUID()
}

export function workerName(workers: Worker[], workerId: string): string {
  return workers.find((w) => w.id === workerId)?.name ?? 'Nepoznat'
}

export function parseSpreadsheetId(input: string): string | null {
  const trimmed = input.trim()
  const fromUrl = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/)
  if (fromUrl) return fromUrl[1]
  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) return trimmed
  return null
}

export function mergeEntries(local: WorkEntry[], remote: WorkEntry[]): WorkEntry[] {
  const map = new Map(local.map((e) => [e.id, e]))
  for (const r of remote) {
    const l = map.get(r.id)
    if (!l || r.updatedAt >= l.updatedAt) map.set(r.id, r)
  }
  return [...map.values()].sort(
    (a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt),
  )
}

export function mergeWorkers(local: Worker[], remote: Worker[]): Worker[] {
  const map = new Map(local.map((w) => [w.id, w]))
  for (const r of remote) {
    if (!map.has(r.id)) map.set(r.id, r)
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'hr'))
}

function sortedExportRows(state: AppState, entries: WorkEntry[]) {
  return [...entries]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((e) => ({
      Datum: e.date,
      Radnik: workerName(state.workers, e.workerId),
      Aktivnost: e.activity,
      Sati: e.hours,
      Napomena: e.note,
    }))
}

export function exportCsv(state: AppState, entries: WorkEntry[]): void {
  const rows = sortedExportRows(state, entries)
  const header = 'Datum;Radnik;Aktivnost;Sati;Napomena'
  const lines = rows.map(
    (r) =>
      `${r.Datum};${r.Radnik};${r.Aktivnost};${String(r.Sati).replace('.', ',')};${r.Napomena}`,
  )
  const blob = new Blob(['\uFEFF' + [header, ...lines].join('\n')], {
    type: 'text/csv;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `opg-zdunic-radni-sati-${todayISO()}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export async function exportExcel(state: AppState, entries: WorkEntry[]): Promise<void> {
  const XLSX = await import('xlsx')
  const rows = sortedExportRows(state, entries)
  const entriesSheet = XLSX.utils.json_to_sheet(rows)
  const workersSheet = XLSX.utils.json_to_sheet(
    state.workers.map((w) => ({ Ime: w.name, ID: w.id })),
  )
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, entriesSheet, 'Radni sati')
  XLSX.utils.book_append_sheet(wb, workersSheet, 'Radnici')
  XLSX.writeFile(wb, `opg-zdunic-radni-sati-${todayISO()}.xlsx`)
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export async function exportWord(state: AppState, entries: WorkEntry[]): Promise<void> {
  const {
    Document,
    Packer,
    Paragraph,
    Table,
    TableRow,
    TableCell,
    TextRun,
    HeadingLevel,
    WidthType,
  } = await import('docx')

  const rows = sortedExportRows(state, entries)
  const headers = ['Datum', 'Radnik', 'Aktivnost', 'Sati', 'Napomena']

  const cell = (text: string, bold = false) =>
    new TableCell({
      children: [
        new Paragraph({
          children: [new TextRun({ text: text || '—', bold })],
        }),
      ],
    })

  const headerRow = new TableRow({
    children: headers.map((h) => cell(h, true)),
  })

  const dataRows = rows.map(
    (r) =>
      new TableRow({
        children: [
          cell(r.Datum),
          cell(r.Radnik),
          cell(r.Aktivnost),
          cell(String(r.Sati).replace('.', ',')),
          cell(r.Napomena),
        ],
      }),
  )

  const workersRows = state.workers.map(
    (w) =>
      new TableRow({
        children: [cell(w.name)],
      }),
  )

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            text: 'OPG Zdunić — evidencija radnih sati',
            heading: HeadingLevel.HEADING_1,
          }),
          new Paragraph({
            children: [
              new TextRun({ text: `Datum izvoza: ${formatDateHR(todayISO())}`, italics: true }),
            ],
          }),
          new Paragraph({ text: '' }),
          new Paragraph({ text: 'Unosi', heading: HeadingLevel.HEADING_2 }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: rows.length ? [headerRow, ...dataRows] : [headerRow],
          }),
          new Paragraph({ text: '' }),
          new Paragraph({ text: 'Radnici', heading: HeadingLevel.HEADING_2 }),
          new Table({
            width: { size: 40, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({ children: [cell('Ime', true)] }),
              ...workersRows,
            ],
          }),
        ],
      },
    ],
  })

  const blob = await Packer.toBlob(doc)
  downloadBlob(blob, `opg-zdunic-radni-sati-${todayISO()}.docx`)
}
