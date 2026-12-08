import { configureApi, normalizeApiOrigin } from '@orange-tv/shared'

let serverConfigured = false

/** Configure shared API origin for Server Components / Route Handlers. */
export function ensureServerApiOrigin(): void {
  if (serverConfigured) return
  // Server fetch cannot use Next rewrites; always need an absolute backend origin.
  const origin =
    normalizeApiOrigin(process.env.API_ORIGIN) ||
    normalizeApiOrigin(process.env.NEXT_PUBLIC_API_BASE_URL) ||
    normalizeApiOrigin(process.env.DEV_PROXY_TARGET) ||
    'http://127.0.0.1:8080'
  configureApi(origin)
  serverConfigured = true
}

/** Configure shared API origin in the browser (config.js > env). */
export function ensureClientApiOrigin(): void {
  if (typeof window === 'undefined') return
  const runtime = normalizeApiOrigin(window.__ORANGE_TV_CONFIG__?.apiBaseUrl)
  if (runtime) {
    configureApi(runtime)
    return
  }
  const buildTime = normalizeApiOrigin(process.env.NEXT_PUBLIC_API_BASE_URL)
  configureApi(buildTime || undefined)
}
