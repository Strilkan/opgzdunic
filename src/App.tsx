import { useCallback, useEffect, useMemo, useState } from 'react'
import type { AppState, Worker, WorkEntry } from './types'
import { loadPersisted } from './storage'
import { WorkersPanel } from './components/WorkersPanel'
import { GoogleSyncPanel } from './components/GoogleSyncPanel'
import { HelpPanel } from './components/HelpPanel'
import { useGoogleSync } from './hooks/useGoogleSync'
import { useAutoSave } from './hooks/useAutoSave'
import {
  ACTIVITIES,
  exportCsv,
  exportExcel,
  exportWord,
  formatDateHR,
  formatHours,
  monthKey,
  newId,
  nowISO,
  sumHours,
  todayISO,
  workerName,
} from './utils'

export default function App() {
  const persisted = loadPersisted()
  const d = persisted.draft

  const [state, setState] = useState<AppState>(persisted.state)
  const [date, setDate] = useState(d?.date ?? todayISO())
  const [hours, setHours] = useState(d?.hours ?? '8')
  const [workerId, setWorkerId] = useState(d?.workerId ?? '')
  const [activity, setActivity] = useState<string>(
    d?.activity && ACTIVITIES.includes(d.activity as (typeof ACTIVITIES)[number])
      ? d.activity
      : ACTIVITIES[0],
  )
  const [customActivity, setCustomActivity] = useState(d?.customActivity ?? '')
  const [note, setNote] = useState(d?.note ?? '')
  const [newWorkerName, setNewWorkerName] = useState(d?.newWorkerName ?? '')
  const [filterMonth, setFilterMonth] = useState(
    d?.filterMonth ?? todayISO().slice(0, 7),
  )
  const [filterWorkerId, setFilterWorkerId] = useState(d?.filterWorkerId ?? '')
  const [savedHint, setSavedHint] = useState(false)
  const [autoSaved, setAutoSaved] = useState(false)

  const google = useGoogleSync(state, setState)

  const draft = useMemo(
    () => ({
      date,
      hours,
      workerId,
      activity,
      customActivity,
      note,
      newWorkerName,
      filterMonth,
      filterWorkerId,
    }),
    [
      date,
      hours,
      workerId,
      activity,
      customActivity,
      note,
      newWorkerName,
      filterMonth,
      filterWorkerId,
    ],
  )

  const flashAutoSaved = useCallback(() => {
    setAutoSaved(true)
    window.setTimeout(() => setAutoSaved(false), 1500)
  }, [])

  useAutoSave(state, draft, flashAutoSaved)

  useEffect(() => {
    if (state.workers.length && !workerId) {
      setWorkerId(state.workers[0].id)
    }
    if (workerId && !state.workers.some((w) => w.id === workerId)) {
      setWorkerId(state.workers[0]?.id ?? '')
    }
  }, [state.workers, workerId])

  const resolvedActivity =
    activity === 'Ostalo' ? customActivity.trim() || 'Ostalo' : activity

  const filtered = useMemo(() => {
    let list = state.entries.filter((e) => monthKey(e.date) === filterMonth)
    if (filterWorkerId) list = list.filter((e) => e.workerId === filterWorkerId)
    return list.sort(
      (a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt),
    )
  }, [state.entries, filterMonth, filterWorkerId])

  const todayTotal = useMemo(
    () => sumHours(state.entries.filter((e) => e.date === todayISO())),
    [state.entries],
  )

  const monthTotal = useMemo(
    () =>
      sumHours(
        state.entries.filter((e) => monthKey(e.date) === filterMonth),
      ),
    [state.entries, filterMonth],
  )

  const workerMonthTotals = useMemo(() => {
    const monthEntries = state.entries.filter(
      (e) => monthKey(e.date) === filterMonth,
    )
    return state.workers
      .map((w) => ({
        worker: w,
        total: sumHours(monthEntries.filter((e) => e.workerId === w.id)),
      }))
      .filter((x) => x.total > 0)
      .sort((a, b) => b.total - a.total)
  }, [state.entries, state.workers, filterMonth])

  const monthOptions = useMemo(() => {
    const months = new Set(state.entries.map((e) => monthKey(e.date)))
    months.add(filterMonth)
    months.add(todayISO().slice(0, 7))
    return [...months].sort((a, b) => b.localeCompare(a))
  }, [state.entries, filterMonth])

  function setWorkers(workers: Worker[]) {
    setState((prev) => ({ ...prev, workers }))
  }

  function addEntry(e: React.FormEvent) {
    e.preventDefault()
    const h = parseFloat(hours.replace(',', '.'))
    if (!workerId || !Number.isFinite(h) || h <= 0 || h > 24) return

    const entry: WorkEntry = {
      id: newId(),
      date,
      hours: Math.round(h * 100) / 100,
      workerId,
      activity: resolvedActivity,
      note: note.trim(),
      updatedAt: nowISO(),
    }

    setState((prev) => ({
      ...prev,
      entries: [entry, ...prev.entries],
    }))
    setHours('8')
    setNote('')
    setSavedHint(true)
    window.setTimeout(() => setSavedHint(false), 2000)
  }

  function removeEntry(id: string) {
    setState((prev) => ({
      ...prev,
      entries: prev.entries.filter((e) => e.id !== id),
    }))
  }

  const canSubmit = state.workers.length > 0 && workerId

  return (
    <div className="app">
      <header className="header">
        <div className="header__brand">
          <span className="header__mark" aria-hidden="true">
            🌿
          </span>
          <div>
            <h1>OPG Zdunić</h1>
            <p>Evidencija radnih sati</p>
            {autoSaved && (
              <p className="header__autosave" role="status">
                Spremljeno u preglednik
              </p>
            )}
          </div>
        </div>
        <div className="header__stats">
          <div className="stat">
            <span className="stat__label">Danas (svi)</span>
            <strong>{formatHours(todayTotal)}</strong>
          </div>
          <div className="stat">
            <span className="stat__label">Mjesec (svi)</span>
            <strong>{formatHours(monthTotal)}</strong>
          </div>
        </div>
      </header>

      <main className="main">
        <HelpPanel />

        <WorkersPanel
          state={state}
          newWorkerName={newWorkerName}
          onNewWorkerNameChange={setNewWorkerName}
          onChange={setWorkers}
        />

        <GoogleSyncPanel
          clientId={google.clientId}
          connected={google.connected}
          config={google.config}
          status={google.status}
          message={google.message}
          sheetInput={google.sheetInput}
          onSheetInputChange={google.setSheetInput}
          onConnect={google.connect}
          onDisconnect={google.disconnect}
          onLinkNew={google.linkNewSheet}
          onLinkExisting={google.linkExistingSheet}
          onPull={google.pull}
          onPush={google.push}
          onSync={google.syncBoth}
        />

        <section className="card card--form" aria-labelledby="form-title">
          <h2 id="form-title">Novi unos</h2>

          {state.workers.length === 0 ? (
            <p className="empty empty--compact">
              Prvo dodajte radnike u odjeljku iznad.
            </p>
          ) : (
            <form className="form" onSubmit={addEntry}>
              <label className="field">
                <span>Datum</span>
                <input
                  type="date"
                  value={date}
                  onChange={(ev) => setDate(ev.target.value)}
                  required
                />
              </label>

              <label className="field">
                <span>Sati</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0.25}
                  max={24}
                  step={0.25}
                  value={hours}
                  onChange={(ev) => setHours(ev.target.value)}
                  required
                />
              </label>

              <fieldset className="field field--wide">
                <legend>Radnik</legend>
                <div className="chips chips--workers">
                  {state.workers.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      className={`chip ${workerId === w.id ? 'chip--on' : ''}`}
                      onClick={() => setWorkerId(w.id)}
                    >
                      {w.name}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset className="field field--wide activities">
                <legend>Aktivnost</legend>
                <div className="chips">
                  {ACTIVITIES.map((a) => (
                    <button
                      key={a}
                      type="button"
                      className={`chip ${activity === a ? 'chip--on' : ''}`}
                      onClick={() => setActivity(a)}
                    >
                      {a}
                    </button>
                  ))}
                </div>
                {activity === 'Ostalo' && (
                  <input
                    type="text"
                    className="custom-activity"
                    placeholder="Opišite rad..."
                    value={customActivity}
                    onChange={(ev) => setCustomActivity(ev.target.value)}
                  />
                )}
              </fieldset>

              <label className="field field--wide">
                <span>Napomena (opcionalno)</span>
                <input
                  type="text"
                  placeholder="npr. parcela B-3"
                  value={note}
                  onChange={(ev) => setNote(ev.target.value)}
                />
              </label>

              <button
                type="submit"
                className="btn btn--primary"
                disabled={!canSubmit}
              >
                Spremi unos
              </button>
              {savedHint && (
                <p className="hint hint--ok" role="status">
                  Spremljeno lokalno
                  {google.config && google.connected ? ' · sinkronizacija s Googleom' : ''}
                </p>
              )}
            </form>
          )}
        </section>

        <section className="card card--list" aria-labelledby="list-title">
          <div className="list-head">
            <h2 id="list-title">Pregled</h2>
            <div className="list-actions">
              <label className="field field--inline">
                <span className="sr-only">Mjesec</span>
                <select
                  value={filterMonth}
                  onChange={(ev) => setFilterMonth(ev.target.value)}
                >
                  {monthOptions.map((m) => {
                    const [y, mo] = m.split('-')
                    return (
                      <option key={m} value={m}>
                        {mo}. {y}.
                      </option>
                    )
                  })}
                </select>
              </label>
              {state.entries.length > 0 && (
                <div className="export-btns">
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={() => exportCsv(state, filtered)}
                  >
                    CSV
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={() => void exportExcel(state, filtered)}
                  >
                    Excel
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={() => void exportWord(state, filtered)}
                  >
                    Word
                  </button>
                </div>
              )}
            </div>
          </div>

          {state.workers.length > 0 && (
            <div className="filter-workers">
              <button
                type="button"
                className={`chip ${!filterWorkerId ? 'chip--on' : ''}`}
                onClick={() => setFilterWorkerId('')}
              >
                Svi
              </button>
              {state.workers.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  className={`chip ${filterWorkerId === w.id ? 'chip--on' : ''}`}
                  onClick={() => setFilterWorkerId(w.id)}
                >
                  {w.name}
                </button>
              ))}
            </div>
          )}

          {workerMonthTotals.length > 0 && !filterWorkerId && (
            <ul className="worker-totals">
              {workerMonthTotals.map(({ worker, total }) => (
                <li key={worker.id}>
                  <span>{worker.name}</span>
                  <strong>{formatHours(total)}</strong>
                </li>
              ))}
            </ul>
          )}

          {filtered.length === 0 ? (
            <p className="empty">
              Nema unosa za odabrani mjesec i radnika.
            </p>
          ) : (
            <ul className="entries">
              {filtered.map((entry) => (
                <li key={entry.id} className="entry">
                  <div className="entry__main">
                    <time dateTime={entry.date}>{formatDateHR(entry.date)}</time>
                    <span className="entry__hours">{formatHours(entry.hours)}</span>
                  </div>
                  <div className="entry__meta">
                    <strong>{workerName(state.workers, entry.workerId)}</strong>
                    <span>{entry.activity}</span>
                    {entry.note && <em>{entry.note}</em>}
                  </div>
                  <button
                    type="button"
                    className="entry__delete"
                    aria-label="Obriši unos"
                    onClick={() => removeEntry(entry.id)}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      <footer className="footer">
        Sve se automatski sprema u preglednik dok tipkate. Preuzmite CSV,
        Excel ili Word za arhivu. Google Sheets je opcionalan.
      </footer>
    </div>
  )
}
