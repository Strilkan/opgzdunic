import type { SyncStatus } from '../hooks/useGoogleSync'

interface Props {
  clientId: string
  connected: boolean
  config: { spreadsheetId: string; spreadsheetUrl?: string } | null
  status: SyncStatus
  message: string
  sheetInput: string
  onSheetInputChange: (v: string) => void
  onConnect: () => void
  onDisconnect: () => void
  onLinkNew: () => void
  onLinkExisting: () => void
  onPull: () => void
  onPush: () => void
  onSync: () => void
}

export function GoogleSyncPanel({
  clientId,
  connected,
  config,
  status,
  message,
  sheetInput,
  onSheetInputChange,
  onConnect,
  onDisconnect,
  onLinkNew,
  onLinkExisting,
  onPull,
  onPush,
  onSync,
}: Props) {
  const busy = status === 'syncing'

  return (
    <section className="card card--google" aria-labelledby="google-title">
      <h2 id="google-title">Google Sheets</h2>
      <p className="card__desc">
        Povežite vlastiti Google račun i tablicu. Podaci se automatski šalju
        nakon promjena (ako je tablica povezana).
      </p>

      {!clientId && (
        <div className="alert alert--warn">
          <strong>Postavka potrebna:</strong> u datoteku <code>.env</code> dodajte{' '}
          <code>VITE_GOOGLE_CLIENT_ID</code> iz Google Cloud konzole. Upute su u
          README.md.
        </div>
      )}

      {clientId && (
        <>
          <div className="google-row">
            {connected ? (
              <>
                <span className="badge badge--ok">Račun povezan</span>
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={onDisconnect}
                  disabled={busy}
                >
                  Odspoji račun
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn btn--google"
                onClick={onConnect}
                disabled={busy}
              >
                Poveži Google račun
              </button>
            )}
          </div>

          {connected && (
            <>
              <div className="google-actions">
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={onLinkNew}
                  disabled={busy}
                >
                  Nova tablica
                </button>
              </div>

              <label className="field field--wide">
                <span>Postojeća tablica (link ili ID)</span>
                <input
                  type="text"
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  value={sheetInput}
                  onChange={(e) => onSheetInputChange(e.target.value)}
                  disabled={busy}
                />
              </label>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={onLinkExisting}
                disabled={busy}
              >
                Poveži tablicu
              </button>

              {config && (
                <>
                  <p className="sheet-link">
                    Tablica:{' '}
                    <a
                      href={
                        config.spreadsheetUrl ??
                        `https://docs.google.com/spreadsheets/d/${config.spreadsheetId}/edit`
                      }
                      target="_blank"
                      rel="noreferrer"
                    >
                      Otvori u Google Sheets
                    </a>
                  </p>
                  <div className="google-sync-btns">
                    <button
                      type="button"
                      className="btn btn--ghost"
                      onClick={onSync}
                      disabled={busy}
                    >
                      Sinkroniziraj
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost"
                      onClick={onPull}
                      disabled={busy}
                    >
                      Preuzmi
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost"
                      onClick={onPush}
                      disabled={busy}
                    >
                      Pošalji
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </>
      )}

      {message && (
        <p
          className={`sync-msg sync-msg--${status === 'error' ? 'error' : status === 'ok' ? 'ok' : ''}`}
          role="status"
        >
          {message}
        </p>
      )}
    </section>
  )
}
