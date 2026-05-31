import type { AppState, Worker } from '../types'
import { newId } from '../utils'

interface Props {
  state: AppState
  newWorkerName: string
  onNewWorkerNameChange: (name: string) => void
  onChange: (workers: Worker[]) => void
}

export function WorkersPanel({
  state,
  newWorkerName,
  onNewWorkerNameChange,
  onChange,
}: Props) {

  function addWorker(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = newWorkerName.trim()
    if (!trimmed) return
    if (
      state.workers.some((w) => w.name.toLowerCase() === trimmed.toLowerCase())
    ) {
      onNewWorkerNameChange('')
      return
    }
    onChange([...state.workers, { id: newId(), name: trimmed }])
    onNewWorkerNameChange('')
  }

  function removeWorker(id: string) {
    const used = state.entries.some((e) => e.workerId === id)
    if (used) {
      const ok = window.confirm(
        'Radnik ima unose u evidenciji. Ukloniti ga s liste radnika? (Unosi ostaju.)',
      )
      if (!ok) return
    }
    onChange(state.workers.filter((w) => w.id !== id))
  }

  return (
    <section className="card" aria-labelledby="workers-title">
      <h2 id="workers-title">Radnici</h2>
      <p className="card__desc">
        Dodajte sve članove OPG-a. Pri unosu sati birate radnika s liste.
      </p>

      <form className="workers-form" onSubmit={addWorker}>
        <input
          type="text"
          placeholder="Ime i prezime"
          value={newWorkerName}
          onChange={(e) => onNewWorkerNameChange(e.target.value)}
        />
        <button type="submit" className="btn btn--ghost">
          + Dodaj
        </button>
      </form>

      {state.workers.length === 0 ? (
        <p className="empty empty--compact">Još nema radnika. Dodajte barem jednog.</p>
      ) : (
        <ul className="worker-list">
          {state.workers.map((w) => (
            <li key={w.id} className="worker-list__item">
              <span>{w.name}</span>
              <button
                type="button"
                className="worker-list__remove"
                aria-label={`Ukloni ${w.name}`}
                onClick={() => removeWorker(w.id)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
