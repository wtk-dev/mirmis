import { google } from 'googleapis'
import crypto from 'crypto'
import type { GoogleTokens } from './types.js'

const SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets.readonly',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
]

function getOAuthClient() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI,
  )
}

export function buildGoogleOAuthUrl(): { url: string; state: string } {
  const client = getOAuthClient()
  const state = crypto.randomBytes(16).toString('hex')

  const url = client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'consent', // always get refresh token
    state,
  })

  return { url, state }
}

export async function exchangeGoogleCode(code: string): Promise<GoogleTokens> {
  const client = getOAuthClient()
  const { tokens } = await client.getToken(code)

  if (!tokens.access_token) throw new Error('No access token received from Google')

  return {
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token ?? undefined,
    expiry_date: tokens.expiry_date ?? undefined,
    token_type: tokens.token_type ?? undefined,
    scope: tokens.scope ?? undefined,
  }
}

export async function refreshGoogleToken(refreshToken: string): Promise<GoogleTokens> {
  const client = getOAuthClient()
  client.setCredentials({ refresh_token: refreshToken })

  const { credentials } = await client.refreshAccessToken()

  if (!credentials.access_token) throw new Error('No access token received from refresh')

  return {
    access_token: credentials.access_token,
    refresh_token: credentials.refresh_token ?? refreshToken,
    expiry_date: credentials.expiry_date ?? undefined,
  }
}

export function getAuthenticatedClient(accessToken: string, refreshToken?: string) {
  const client = getOAuthClient()
  client.setCredentials({
    access_token: accessToken,
    refresh_token: refreshToken,
  })
  return client
}

export function isTokenExpiringSoon(expiresAt: Date | null): boolean {
  if (!expiresAt) return false
  const fiveMinutesFromNow = new Date(Date.now() + 5 * 60 * 1000)
  return expiresAt <= fiveMinutesFromNow
}
