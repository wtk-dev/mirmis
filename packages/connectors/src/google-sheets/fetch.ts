import { google } from 'googleapis'
import type { SheetIngestionResult } from './types.js'

type DetectedType = 'string' | 'number' | 'date' | 'boolean' | 'mixed'

function detectType(values: unknown[]): DetectedType {
  const nonEmpty = values.filter((v) => v !== null && v !== undefined && v !== '')
  if (nonEmpty.length === 0) return 'string'

  const types = new Set(nonEmpty.map((v) => {
    const s = String(v).trim()
    if (s === 'true' || s === 'false' || s === 'TRUE' || s === 'FALSE') return 'boolean'
    if (!isNaN(Number(s)) && s !== '') return 'number'
    // Simple date detection
    if (/^\d{4}-\d{2}-\d{2}/.test(s) || /^\d{1,2}\/\d{1,2}\/\d{2,4}/.test(s)) return 'date'
    return 'string'
  }))

  if (types.size === 1) return [...types][0] as DetectedType
  // number + empty = still number
  if (types.size === 2 && types.has('number')) return 'number'
  return 'mixed'
}

export async function fetchSpreadsheetData(
  auth: ReturnType<typeof google.auth.OAuth2>,
  spreadsheetId: string,
): Promise<SheetIngestionResult[]> {
  const sheets = google.sheets({ version: 'v4', auth })

  // Get sheet metadata
  const meta = await sheets.spreadsheets.get({ spreadsheetId })
  const sheetNames = (meta.data.sheets ?? []).map((s) => s.properties?.title).filter(Boolean) as string[]

  const results: SheetIngestionResult[] = []

  for (const sheetName of sheetNames) {
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: sheetName,
      valueRenderOption: 'UNFORMATTED_VALUE',
    })

    const values = response.data.values ?? []
    if (values.length < 2) continue // Need at least headers + 1 row

    const headers = values[0].map((h) => String(h).trim())
    const dataRows = values.slice(1)

    const rows: Record<string, unknown>[] = dataRows.map((row) => {
      const obj: Record<string, unknown> = {}
      headers.forEach((header, i) => {
        obj[header] = row[i] ?? null
      })
      return obj
    })

    // Sample up to 50 rows for type detection
    const sample = dataRows.slice(0, 50)
    const detectedTypes: Record<string, DetectedType> = {}
    headers.forEach((header, i) => {
      const columnValues = sample.map((row) => row[i])
      detectedTypes[header] = detectType(columnValues)
    })

    results.push({
      sheetName,
      headers,
      rows,
      rowCount: rows.length,
      detectedTypes,
    })
  }

  return results
}

export async function listSpreadsheets(
  auth: ReturnType<typeof google.auth.OAuth2>,
): Promise<Array<{ id: string; name: string; modifiedTime: string }>> {
  const drive = google.drive({ version: 'v3', auth })

  const response = await drive.files.list({
    q: "mimeType='application/vnd.google-apps.spreadsheet' and trashed=false",
    fields: 'files(id, name, modifiedTime)',
    orderBy: 'modifiedTime desc',
    pageSize: 50,
  })

  return (response.data.files ?? []).map((f) => ({
    id: f.id!,
    name: f.name!,
    modifiedTime: f.modifiedTime!,
  }))
}
