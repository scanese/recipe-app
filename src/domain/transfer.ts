import {
  describeIssues, EXPORT_FORMAT, EXPORT_VERSION, exportSchema,
  type ExportFile, type Product, type Recipe,
} from './schema'

export function buildExport(recipes: Recipe[], products: Product[], now = new Date()): ExportFile {
  return { format: EXPORT_FORMAT, version: EXPORT_VERSION, exportedAt: now.toISOString(), recipes, products }
}

export type ParseResult = { ok: true; data: ExportFile } | { ok: false; errors: string[] }

export function parseExport(json: string): ParseResult {
  let raw: unknown
  try {
    raw = JSON.parse(json.replace(/^\uFEFF/, ''))
  } catch {
    return { ok: false, errors: ['This file is not valid JSON. It may be damaged or incomplete.'] }
  }
  const head = raw as { format?: unknown; version?: unknown } | null
  if (typeof head !== 'object' || head === null || head.format !== EXPORT_FORMAT) {
    return { ok: false, errors: ['This is not an export from this app.'] }
  }
  if (head.version !== EXPORT_VERSION) {
    return { ok: false, errors: [`This file uses version ${String(head.version)}, which this app cannot read.`] }
  }
  const result = exportSchema.safeParse(raw)
  return result.success
    ? { ok: true, data: result.data }
    : { ok: false, errors: describeIssues(result.error) }
}
