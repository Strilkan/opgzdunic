export const SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets'
export const GIS_SCRIPT = 'https://accounts.google.com/gsi/client'

export function getGoogleClientId(): string {
  return import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() ?? ''
}
