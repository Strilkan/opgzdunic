import { useEffect, useRef } from 'react'
import type { AppState, FormDraft } from '../types'
import { savePersisted } from '../storage'

const DEBOUNCE_MS = 200

export function useAutoSave(
  state: AppState,
  draft: FormDraft,
  onSaved?: () => void,
) {
  const isFirst = useRef(true)
  const onSavedRef = useRef(onSaved)
  onSavedRef.current = onSaved

  useEffect(() => {
    if (isFirst.current) {
      isFirst.current = false
      return
    }

    const timer = window.setTimeout(() => {
      savePersisted(state, draft)
      onSavedRef.current?.()
    }, DEBOUNCE_MS)

    return () => window.clearTimeout(timer)
  }, [state, draft])
}
