export type SearchParams = Record<string, string | string[] | undefined>

export function readParam(sp: SearchParams, key: string): string {
  const value = sp[key]
  const raw = Array.isArray(value) ? value[0] || '' : value || ''
  return raw.trim()
}

export function readPositiveInt(sp: SearchParams, key: string, max = 1_000_000_000): number {
  const raw = readParam(sp, key)
  if (!/^\d+$/.test(raw)) return 0
  const n = Number(raw)
  if (!Number.isSafeInteger(n) || n <= 0 || n > max) return 0
  return n
}

export function parseRouteId(raw: string | undefined): number {
  if (!raw || !/^\d+$/.test(raw)) return 0
  const n = Number(raw)
  if (!Number.isSafeInteger(n) || n <= 0) return 0
  return n
}
