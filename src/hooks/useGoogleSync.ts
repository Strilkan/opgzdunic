import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import type { AppState, GoogleSyncConfig } from '../types'
import { loadGoogleConfig, saveGoogleConfig } from '../storage'
import { mergeEntries, mergeWorkers, parseSpreadsheetId } from '../utils'
import { getGoogleClientId } from '../google/config'
import { getStoredToken, revokeGoogleAccess, requestGoogleToken } from '../google/auth'
import {
  createSpreadsheet,
  pullFromSheet,
  pushToSheet,
  testSpreadsheetAccess,
} from '../google/sheets'

export type SyncStatus = 'idle' | 'syncing' | 'ok' | 'error'

export function useGoogleSync(
  state: AppState,
  setState: Dispatch<SetStateAction<AppState>>,
) {
  const [config, setConfig] = useState<GoogleSyncConfig | null>(loadGoogleConfig)
  const [connected, setConnected] = useState(() => !!getStoredToken())
  const [status, setStatus] = useState<SyncStatus>('idle')
  const [message, setMessage] = useState('')
  const [sheetInput, setSheetInput] = useState(config?.spreadsheetId ?? '')
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const skipPushRef = useRef(false)

  const clientId = getGoogleClientId()

  const setSyncMessage = useCallback((s: SyncStatus, msg: string) => {
    setStatus(s)
    setMessage(msg)
    if (s === 'ok') {
      window.setTimeout(() => {
        setStatus((cur) => (cur === 'ok' ? 'idle' : cur))
        setMessage((cur) => (cur === msg ? '' : cur))
      }, 3000)
    }
  }, [])

  const persistConfig = useCallback((next: GoogleSyncConfig | null) => {
    setConfig(next)
    saveGoogleConfig(next)
    if (next?.spreadsheetId) setSheetInput(next.spreadsheetId)
  }, [])

  const connect = useCallback(async () => {
    try {
      setSyncMessage('syncing', 'Povezivanje s Googleom...')
      await requestGoogleToken('consent')
      setConnected(true)
      setSyncMessage('ok', 'Google račun povezan.')
    } catch (err) {
      setConnected(false)
      setSyncMessage('error', err instanceof Error ? err.message : 'Greška prijave.')
    }
  }, [setSyncMessage])

  const disconnect = useCallback(() => {
    revokeGoogleAccess()
    setConnected(false)
    setSyncMessage('idle', '')
  }, [setSyncMessage])

  const linkNewSheet = useCallback(async () => {
    try {
      setSyncMessage('syncing', 'Kreiranje Google tablice...')
      await requestGoogleToken()
      const created = await createSpreadsheet()
      persistConfig({
        spreadsheetId: created.spreadsheetId,
        spreadsheetUrl: created.spreadsheetUrl,
      })
      await pushToSheet(created.spreadsheetId, state)
      setSyncMessage('ok', 'Nova tablica kreirana i sinkronizirana.')
    } catch (err) {
      setSyncMessage('error', err instanceof Error ? err.message : 'Greška.')
    }
  }, [persistConfig, setSyncMessage, state])

  const linkExistingSheet = useCallback(async () => {
    const id = parseSpreadsheetId(sheetInput)
    if (!id) {
      setSyncMessage('error', 'Unesite ispravan ID ili link tablice.')
      return
    }
    try {
      setSyncMessage('syncing', 'Povezivanje tablice...')
      await requestGoogleToken()
      await testSpreadsheetAccess(id)
      persistConfig({
        spreadsheetId: id,
        spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${id}/edit`,
      })
      setSyncMessage('ok', 'Tablica povezana.')
    } catch (err) {
      setSyncMessage('error', err instanceof Error ? err.message : 'Greška.')
    }
  }, [persistConfig, setSyncMessage, sheetInput])

  const pull = useCallback(async () => {
    if (!config?.spreadsheetId) return
    try {
      setSyncMessage('syncing', 'Preuzimanje s Googlea...')
      skipPushRef.current = true
      const remote = await pullFromSheet(config.spreadsheetId)
      setState((prev) => ({
        entries: mergeEntries(prev.entries, remote.entries),
        workers: mergeWorkers(prev.workers, remote.workers),
      }))
      setSyncMessage('ok', 'Podaci preuzeti s Google tablice.')
    } catch (err) {
      setSyncMessage('error', err instanceof Error ? err.message : 'Greška preuzimanja.')
    } finally {
      window.setTimeout(() => {
        skipPushRef.current = false
      }, 500)
    }
  }, [config?.spreadsheetId, setState, setSyncMessage])

  const push = useCallback(async () => {
    if (!config?.spreadsheetId) return
    try {
      setSyncMessage('syncing', 'Slanje na Google...')
      await pushToSheet(config.spreadsheetId, state)
      setSyncMessage('ok', 'Podaci poslani na Google tablicu.')
    } catch (err) {
      setSyncMessage('error', err instanceof Error ? err.message : 'Greška slanja.')
    }
  }, [config?.spreadsheetId, setSyncMessage, state])

  const syncBoth = useCallback(async () => {
    if (!config?.spreadsheetId) return
    try {
      setSyncMessage('syncing', 'Sinkronizacija...')
      skipPushRef.current = true
      const remote = await pullFromSheet(config.spreadsheetId)
      let merged: AppState = {
        entries: mergeEntries(state.entries, remote.entries),
        workers: mergeWorkers(state.workers, remote.workers),
      }
      setState(merged)
      await pushToSheet(config.spreadsheetId, merged)
      setSyncMessage('ok', 'Sinkronizacija završena.')
    } catch (err) {
      setSyncMessage('error', err instanceof Error ? err.message : 'Greška sinkronizacije.')
    } finally {
      window.setTimeout(() => {
        skipPushRef.current = false
      }, 800)
    }
  }, [config?.spreadsheetId, setState, setSyncMessage, state])

  useEffect(() => {
    if (!connected || !config?.spreadsheetId || skipPushRef.current) return
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      push().catch(() => {})
    }, 2500)
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [connected, config?.spreadsheetId, state, push])

  return {
    clientId,
    config,
    connected,
    status,
    message,
    sheetInput,
    setSheetInput,
    connect,
    disconnect,
    linkNewSheet,
    linkExistingSheet,
    pull,
    push,
    syncBoth,
    persistConfig,
  }
}
