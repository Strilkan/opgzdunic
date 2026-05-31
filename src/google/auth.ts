import type { TokenClient, TokenResponse } from './gis'
import { getGoogleClientId, GIS_SCRIPT, SHEETS_SCOPE } from './config'

const TOKEN_KEY = 'opg-google-access-token'
const TOKEN_EXP_KEY = 'opg-google-token-exp'

let gisLoadPromise: Promise<void> | null = null
let tokenClient: TokenClient | null = null

export function loadGisScript(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve()
  if (gisLoadPromise) return gisLoadPromise

  gisLoadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${GIS_SCRIPT}"]`)
    if (existing) {
      existing.addEventListener('load', () => resolve())
      existing.addEventListener('error', () => reject(new Error('GIS script failed')))
      return
    }
    const script = document.createElement('script')
    script.src = GIS_SCRIPT
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('GIS script failed'))
    document.head.appendChild(script)
  })

  return gisLoadPromise
}

function storeToken(response: TokenResponse): void {
  if (!response.access_token) return
  const expiresAt = Date.now() + (response.expires_in ?? 3600) * 1000 - 60_000
  sessionStorage.setItem(TOKEN_KEY, response.access_token)
  sessionStorage.setItem(TOKEN_EXP_KEY, String(expiresAt))
}

export function getStoredToken(): string | null {
  const token = sessionStorage.getItem(TOKEN_KEY)
  const exp = sessionStorage.getItem(TOKEN_EXP_KEY)
  if (!token || !exp) return null
  if (Date.now() > Number(exp)) {
    clearStoredToken()
    return null
  }
  return token
}

export function clearStoredToken(): void {
  sessionStorage.removeItem(TOKEN_KEY)
  sessionStorage.removeItem(TOKEN_EXP_KEY)
}

export function revokeGoogleAccess(): void {
  const token = sessionStorage.getItem(TOKEN_KEY)
  if (token && window.google?.accounts?.oauth2) {
    window.google.accounts.oauth2.revoke(token, () => {})
  }
  clearStoredToken()
  tokenClient = null
}

export async function requestGoogleToken(
  prompt: '' | 'consent' = '',
): Promise<string> {
  const clientId = getGoogleClientId()
  if (!clientId) {
    throw new Error('Nije postavljen VITE_GOOGLE_CLIENT_ID u .env datoteci.')
  }

  const cached = getStoredToken()
  if (cached && !prompt) return cached

  await loadGisScript()
  if (!window.google?.accounts?.oauth2) {
    throw new Error('Google prijava nije učitana.')
  }

  return new Promise((resolve, reject) => {
    if (!tokenClient) {
      tokenClient = window.google!.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: SHEETS_SCOPE,
        callback: (response) => {
          if (response.error) {
            reject(new Error(response.error))
            return
          }
          storeToken(response)
          resolve(response.access_token)
        },
        error_callback: (err) => {
          reject(new Error(err?.message ?? 'Prijava nije uspjela.'))
        },
      })
    }

    tokenClient!.requestAccessToken({ prompt: prompt || undefined })
  })
}
