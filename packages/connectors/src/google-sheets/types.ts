export interface SheetIngestionResult {
  sheetName: string
  headers: string[]
  rows: Record<string, unknown>[]
  rowCount: number
  detectedTypes: Record<string, 'string' | 'number' | 'date' | 'boolean' | 'mixed'>
}

export interface GoogleTokens {
  access_token: string
  refresh_token?: string
  expiry_date?: number
  token_type?: string
  scope?: string
}
