export interface TokenResponse {
  access_token: string
  expires_in: number
  scope: string
  token_type: string
  error?: string
}

export interface TokenClient {
  requestAccessToken: (overrides?: { prompt?: string }) => void
}

export interface TokenClientConfig {
  client_id: string
  scope: string
  callback: (response: TokenResponse) => void
  error_callback?: (err: { type?: string; message?: string }) => void
}

export interface GoogleAccounts {
  oauth2: {
    initTokenClient: (config: TokenClientConfig) => TokenClient
    revoke: (token: string, done: () => void) => void
  }
}

declare global {
  interface Window {
    google?: { accounts: GoogleAccounts }
  }
}
