export type ApiResponse<T = unknown> = {
  code: number
  message: string
  data: T
  cause?: string
}

export type PageData<T = unknown> = {
  list: T[]
  total: number
  page: number
  page_size: number
  total_pages: number
}

export const CLIENT_API_BASE = '/api/client/v1'
export const ADMIN_API_BASE = '/api/admin/v1'

/** Build-time default from VITE_API_BASE_URL; overridden by runtime config.js when set. */
let buildTimeApiOrigin = ''

/**
 * Normalize an API origin: must be http(s), trailing slash stripped.
 * Returns '' for empty/invalid values (caller falls back to same-origin).
 */
export function normalizeApiOrigin(value: string | undefined | null): string {
  if (value === undefined || value === null) return ''
  const trimmed = String(value).trim()
  if (!trimmed) return ''
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      console.warn(`[orange-tv] invalid API origin (need http/https): ${trimmed}`)
      return ''
    }
    if (url.pathname && url.pathname !== '/') {
      console.warn(
        `[orange-tv] API origin path ignored, use origin only (no /api): ${trimmed} → ${url.origin}`,
      )
    }
    return url.origin
  } catch {
    console.warn(`[orange-tv] invalid API origin: ${trimmed}`)
    return ''
  }
}

/**
 * Register the build-time API origin (from import.meta.env.VITE_API_BASE_URL).
 * Call once at app startup before any API requests.
 */
export function configureApi(origin: string | undefined | null): void {
  buildTimeApiOrigin = normalizeApiOrigin(origin)
}

/**
 * Resolve API origin priority:
 * 1. window.__ORANGE_TV_CONFIG__.apiBaseUrl (runtime config.js)
 * 2. build-time VITE_API_BASE_URL via configureApi
 * 3. '' → same-origin relative paths
 */
export function getApiOrigin(): string {
  if (typeof window !== 'undefined') {
    const runtime = normalizeApiOrigin(window.__ORANGE_TV_CONFIG__?.apiBaseUrl)
    if (runtime) return runtime
  }
  return buildTimeApiOrigin
}

/** Business ended but the publisher is still connected. UI should refresh as stopped. */
export const LiveMediaDisconnectFailedCode = 4001118

export function isLiveMediaDisconnectError(err: unknown): boolean {
  return err instanceof ApiError && err.code === LiveMediaDisconnectFailedCode
}

export class ApiError extends Error {
  code: number
  httpStatus: number

  constructor(message: string, code = -1, httpStatus = 500) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.httpStatus = httpStatus
  }
}

export type RequestOptions = RequestInit & {
  token?: string | null
  query?: Record<string, string | number | boolean | undefined | null | string[]>
}

function buildURL(base: string, path: string, query?: RequestOptions['query']): string {
  const origin = getApiOrigin()
  const fallbackBase =
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost'
  const url = new URL(`${base}${path}`, origin || fallbackBase)
  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '') return
      if (Array.isArray(value)) {
        value.forEach((v) => {
          if (v === undefined || v === null || v === '') return
          url.searchParams.append(key, String(v))
        })
        return
      }
      url.searchParams.set(key, String(value))
    })
  }
  // Absolute URL when custom origin is set; relative path keeps same-origin / proxy behavior.
  return origin ? url.href : url.pathname + url.search
}

/** Resolve a full or relative API URL for non-apiRequest callers (e.g. backup download, media src). */
export function resolveApiUrl(
  base: string,
  path = '',
  query?: RequestOptions['query'],
): string {
  return buildURL(base, path, query)
}

export async function apiRequest<T>(
  base: string,
  path: string,
  options: RequestOptions = {},
): Promise<ApiResponse<T>> {
  const { token, query, headers, ...init } = options
  const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData
  const res = await fetch(buildURL(base, path, query), {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init.body && !isFormData ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(headers ?? {}),
    },
  })

  let payload: ApiResponse<T> | null = null
  try {
    payload = (await res.json()) as ApiResponse<T>
  } catch {
    // ignore non-json
  }

  if (!res.ok) {
    throw new ApiError(
      payload?.message || `HTTP ${res.status}`,
      payload?.code ?? res.status,
      res.status,
    )
  }
  if (!payload) {
    throw new ApiError(`空响应 HTTP ${res.status}`, -1, res.status)
  }
  if (payload.code !== 0) {
    throw new ApiError(payload.message || '请求失败', payload.code, res.status)
  }
  return payload
}

export async function apiGet<T>(
  base: string,
  path: string,
  options?: RequestOptions,
): Promise<ApiResponse<T>> {
  return apiRequest<T>(base, path, { ...options, method: 'GET' })
}

export async function apiPost<T>(
  base: string,
  path: string,
  body?: unknown,
  options?: RequestOptions,
): Promise<ApiResponse<T>> {
  return apiRequest<T>(base, path, {
    ...options,
    method: 'POST',
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

export async function apiPut<T>(
  base: string,
  path: string,
  body?: unknown,
  options?: RequestOptions,
): Promise<ApiResponse<T>> {
  return apiRequest<T>(base, path, {
    ...options,
    method: 'PUT',
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

export async function apiDelete<T>(
  base: string,
  path: string,
  options?: RequestOptions,
): Promise<ApiResponse<T>> {
  return apiRequest<T>(base, path, { ...options, method: 'DELETE' })
}

/** Multipart upload helper; do not set Content-Type (browser adds boundary). */
export async function apiUpload<T>(
  base: string,
  path: string,
  formData: FormData,
  options?: RequestOptions,
): Promise<ApiResponse<T>> {
  return apiRequest<T>(base, path, {
    ...options,
    method: 'POST',
    body: formData,
  })
}

// Shared domain types
export type AdminProfile = {
  id: number
  username: string
  nickname: string
  email: string
  avatar: string
  role: string
  status: number
}

export type UpdateProfileRequest = {
  nickname: string
  email: string
  avatar: string
}

export type ChangePasswordRequest = {
  old_password: string
  new_password: string
}

export type LoginResult = {
  access_token: string
  token_type: string
  expires_in: number
  admin: AdminProfile
}

export type Category = {
  id: number
  name: string
  parent_id: number
  sort_order: number
  status: number
  children?: Category[]
}

export type ClientCategory = {
  id: number
  name: string
  parent_id: number
  sort_order: number
  children?: ClientCategory[]
}

export type NamedItem = { id: number; name: string }

export type VideoListItem = {
  id: number
  title: string
  subtitle: string
  cover: string
  poster: string
  year: number
  region: string
  language: string
  rating: number
  category_id: number
  category_name?: string
  publish_status: number
  serial_status: number
  duration: number
  view_count: number
  tags?: NamedItem[]
  created_at?: string
  updated_at?: string
}

export type ClientVideoListItem = {
  id: number
  title: string
  subtitle: string
  cover: string
  poster: string
  year: number
  region: string
  language: string
  rating: number
  category_id: number
  serial_status: number
  duration: number
  view_count: number
  tags?: NamedItem[]
}

export type VideoSourceEpisode = {
  id: number
  episode: number
  title: string
  url: string
  quality: string
  format: string
  status: number
}

export type VideoSourceGroup = {
  id: number
  name: string
  episodes: VideoSourceEpisode[]
}

export type VideoDetailEpisode = {
  id: number
  episode: number
  title: string
}

export type VideoDetailSourceGroup = {
  id: number
  name: string
  episodes: VideoDetailEpisode[]
}

export type PlayEpisodeResponse = {
  url: string
  quality: string
  format: string
}

export type VideoDetail = {
  id: number
  title: string
  subtitle: string
  description: string
  category_id: number
  publish_status: number
  serial_status: number
  cover: string
  poster: string
  year: number
  region: string
  language: string
  duration: number
  release_date?: string
  rating: number
  view_count: number
  directors: NamedItem[]
  actors: NamedItem[]
  tags: NamedItem[]
  sources: VideoSourceGroup[]
}

export type ClientVideoDetail = {
  id: number
  title: string
  subtitle: string
  description: string
  category_id: number
  serial_status: number
  cover: string
  poster: string
  year: number
  region: string
  language: string
  duration: number
  release_date?: string
  rating: number
  rating_count: number
  view_count: number
  directors: NamedItem[]
  actors: NamedItem[]
  tags: NamedItem[]
  sources: VideoDetailSourceGroup[]
}

export type PlaySource = {
  id: number
  name: string
  sort_order: number
  status: number
}

export type PlayEpisode = {
  id: number
  source_id: number
  video_id: number
  episode_number: number
  title: string
  play_url: string
  quality: string
  format: string
  sort_order: number
  status: number
}

export type LiveTVChannel = {
  id: number
  name: string
  category: string
  stream_url: string
  logo: string
  description: string
  sort_order: number
  status: number
}

export type ClientLiveTVChannel = {
  id: number
  name: string
  category: string
  logo: string
  description: string
  sort_order: number
  format?: string
}

export type LiveTVSyncResult = {
  total: number
  created: number
  updated: number
  deleted: number
}

export type LiveTVSyncSourceResponse = {
  source_url: string
}

export type CollectSource = {
  id: number
  name: string
  type: number
  collect_url: string
  cron_expr: string
  play_source_id: number
  play_source_name?: string
  last_collect_at?: string
  status: number
  schedule_enabled: number
  data_range?: string
}

export type CollectCategoryMap = {
  id: number
  source_id: number
  external_category_id: number
  category_id: number
}

export type CollectLog = {
  id: number
  source_id: number
  source_name?: string
  status: number
  collect_count: number
  duration_sec: number
  created_at?: string
}

export type RemoteCategory = {
  type_id: number
  type_name: string
  type_pid: number
}

export type RemoteCategoryResponse = {
  list: RemoteCategory[]
}

export type SiteSettings = {
  name: string
  logo: string
  copyright: string
  icp: string
  seo_keywords: string
  description: string
  analytics_code: string
}

export type APISettings = {
  enable_third_party_collect: boolean
}

export type AdItem = {
  id: number
  ad_key: string
  title: string
  scene: string
  type: string
  content_url: string
  content_code: string | null
  link_url: string
  duration: number
  sort: number
  status: number
}

export type ClientAdItem = {
  id: number
  ad_key: string
  type: string
  content_url: string
  content_code: string | null
  link_url: string
  duration: number
}

export type FeatureSettings = {
  livetv_enabled: boolean
  live_enabled: boolean
  comment_enabled: boolean
  comment_review: boolean
  rating_enabled: boolean
}

export type PlatformFlags = {
  web: boolean
  desktop: boolean
  app: boolean
  tv: boolean
}

export type FeatureMatrix = {
  livetv_enabled: PlatformFlags
  live_enabled: PlatformFlags
  comment_enabled: PlatformFlags
  comment_review: PlatformFlags
  rating_enabled: PlatformFlags
}

export type LiveProvider = 'self' | 'aliyun' | 'qiniu'

/** Aliyun live config. Secret fields are empty on GET; empty string on save means unchanged. */
export type LiveAliyunSettings = {
  push_domain: string
  play_domain: string
  app_name: string
  region: string
  push_auth_key: string
  push_auth_key_configured: boolean
  play_auth_key: string
  play_auth_key_configured: boolean
  access_key_id: string
  access_key_id_configured: boolean
  access_key_secret: string
  access_key_secret_configured: boolean
}

/** Qiniu live config. Secret fields are empty on GET; empty string on save means unchanged. */
export type LiveQiniuSettings = {
  hub: string
  push_domain: string
  play_domain: string
  access_key: string
  access_configured: boolean
  secret_key: string
  secret_configured: boolean
}

/** Admin settings group=live. Never expose to the client app. */
export type LiveSettings = {
  provider: LiveProvider
  auth_enabled: boolean
  push_ttl_seconds: number
  play_ttl_seconds: number
  sign_secret_configured: boolean
  /** Always empty from GET. Non-empty save replaces the HMAC secret. */
  sign_secret: string
  /** Always empty from GET. Non-empty save replaces the SRS hook secret. */
  hook_secret: string
  /** Orange TV service origin for SRS/Nginx callback URLs (no path). */
  api_base_url: string
  srs_api_base: string
  srs_hook_url: string
  play_auth_url: string
  push_server: string
  play_hls_template: string
  play_flv_template: string
  aliyun: LiveAliyunSettings
  qiniu: LiveQiniuSettings
}

/** Apply status: 0=pending, 1=approved, 2=rejected */
export type AdminLiveApplyItem = {
  id: number
  user_id: number
  user_str_id: string
  nickname: string
  email: string
  avatar: string
  reason: string
  contact: string
  status: number
  review_admin_id: number
  review_remark: string
  reviewed_at?: string
  created_at: string
}

export type AdminLiveStreamerItem = {
  user_id: number
  user_str_id: string
  nickname: string
  email: string
  avatar: string
  streamer_at?: string
  room_id: number
  room_title: string
  /** Room status: 0=idle, 1=living, 2=banned */
  room_status: number
  category_id: number
  category_name: string
  sub_category_id: number
  sub_category_name: string
}

/** Room status: 0=idle, 1=living, 2=banned */
export type AdminLiveRoomItem = {
  id: number
  user_id: number
  user_str_id: string
  nickname: string
  avatar: string
  category_id: number
  category_name: string
  sub_category_id: number
  sub_category_name: string
  title: string
  cover: string
  notice: string
  stream_key: string
  status: number
  current_session_id?: number
  started_at?: string
  ended_at?: string
  created_at: string
  updated_at: string
}

export type AdminLiveSessionItem = {
  id: number
  room_id: number
  user_id: number
  title: string
  category_id: number
  category_name: string
  sub_category_id: number
  sub_category_name: string
  streamer_nickname: string
  streamer_avatar: string
  started_at: string
  ended_at?: string
  /** host | admin | revoke | banned */
  end_reason: string
}

export type AdminLiveCategoryItem = {
  id: number
  name: string
  /** 0 = top-level (L1) */
  parent_id: number
  /** Parent category name when parent_id > 0 */
  parent_name?: string
  sort: number
  status: number
  created_at: string
  updated_at: string
}

/** Display "L1 · L2" when sub is present; otherwise L1 only. */
export function formatLiveCategoryName(
  categoryName?: string | null,
  subCategoryName?: string | null,
): string {
  const l1 = (categoryName ?? '').trim()
  const l2 = (subCategoryName ?? '').trim()
  if (l1 && l2) return `${l1} · ${l2}`
  return l1 || l2 || ''
}

export type SEOSettings = {
  public_base_url: string
  default_og_image: string
  sitemap_enabled: boolean
  llms_enabled: boolean
  llms_intro: string
  allow_ai_search: boolean
  allow_ai_training: boolean
  google_site_verification: string
  baidu_site_verification: string
  bing_site_verification: string
}

export type PublicSEOSettings = {
  public_base_url: string
  default_og_image: string
  google_site_verification: string
  baidu_site_verification: string
  bing_site_verification: string
}

export type StorageProvider = 'none' | 'aliyun' | 'tencent' | 'qiniu'

export type StorageProviderConfig = {
  bucket: string
  region: string
  endpoint: string
  access_key: string
  secret_key: string
  access_configured: boolean
  secret_configured: boolean
  cdn_domain: string
}

export type StorageSettings = {
  provider: StorageProvider
  aliyun: StorageProviderConfig
  tencent: StorageProviderConfig
  qiniu: StorageProviderConfig
}

export type PaymentAlipayConfig = {
  enabled: boolean
  sandbox: boolean
  app_id: string
  sign_mode: 'key' | 'cert'
  private_key: string
  private_key_configured: boolean
  alipay_public_key: string
  alipay_public_key_configured: boolean
  app_cert: string
  app_cert_configured: boolean
  alipay_public_cert: string
  alipay_public_cert_configured: boolean
  alipay_root_cert: string
  alipay_root_cert_configured: boolean
  notify_url: string
  return_url: string
  pc_web_enabled: boolean
  app_enabled: boolean
}

export type PaymentWechatConfig = {
  enabled: boolean
  mch_id: string
  mch_serial_no: string
  api_v3_key: string
  api_v3_key_configured: boolean
  private_key: string
  private_key_configured: boolean
  app_id_web: string
  app_id_app: string
  notify_url: string
  pc_web_enabled: boolean
  app_enabled: boolean
}

export type PaymentSettings = {
  alipay: PaymentAlipayConfig
  wechat: PaymentWechatConfig
}

export type MediaAsset = {
  id: number
  media_type: string
  owner_kind: string
  owner_id: number
  provider: string
  url: string
  mime: string
  size: number
  original_name: string
  width: number
  height: number
  created_at: string
}

export type UploadMediaResponse = {
  id: number
  url: string
  media_type: string
  mime: string
  size: number
}

export type StoragePingResponse = {
  provider: string
  url: string
  ok: boolean
}

export type SettingsResponse =
  | SiteSettings
  | FeatureSettings
  | PublicSEOSettings
  | Record<string, SiteSettings | FeatureSettings | PublicSEOSettings>

export type UpdateSettingsRequest = {
  group: string
  data: Record<string, unknown>
}

export type SystemLogItem = {
  id: number
  level: number
  module: string
  action: string
  admin_id: number
  content: string
  ip_address: string
  created_at: string
}

export type AdminLoginLogItem = {
  id: number
  user_id: number
  username: string
  ip: string
  user_agent: string
  status: number
  created_at: string
}

export type UserLoginLogItem = {
  id: number
  user_id: number
  email: string
  ip: string
  user_agent: string
  status: number
  created_at: string
}

export type AppLogItem = {
  time: string
  level: string
  msg: string
  fields?: Record<string, unknown>
}

export type AppLogListResponse = {
  list: AppLogItem[]
  has_more: boolean
  next_offset: number
}

// ===== Phase 5 types =====

export type DashboardData = {
  total_videos: number
  today_videos: number
  online_videos: number
  offline_videos: number
  total_categories: number
  total_admins: number
  total_users: number
  online_count: number
  today_pv: number
  today_uv: number
  collect_running: number
}

export type AdminItem = {
  id: number
  username: string
  email: string
  avatar: string
  group_id: number
  group_name: string
  status: number
  last_login_at: string | null
  created_at: string | null
}

export type UserGroupItem = {
  id: number
  name: string
  permissions: string | null
  description: string
  created_at: string | null
}

export type UserItem = {
  id: number
  email: string
  nickname: string
  avatar: string
  status: number
  last_login_at: string | null
  created_at: string | null
}

export type BannerItem = {
  id: number
  title: string
  cover: string
  link: string
  video_id: number
  sort: number
  status: number
}

export type ClientBanner = {
  id: number
  title: string
  cover: string
  link: string
  video_id: number
}

export type StreamerApplyStatus = 'none' | 'pending' | 'approved' | 'rejected'

export type UserProfile = {
  id: number
  str_id: string
  nickname: string
  email: string
  avatar: string
  status: number
  is_streamer: boolean
  streamer_apply_status: StreamerApplyStatus
}

/** streamer_applies.status */
export const LiveApplyStatusPending = 0
export const LiveApplyStatusApproved = 1
export const LiveApplyStatusRejected = 2

/** live_rooms.status */
export const LiveRoomStatusIdle = 0
export const LiveRoomStatusLiving = 1
export const LiveRoomStatusBanned = 2

export type ClientLiveApply = {
  id: number
  reason: string
  contact: string
  status: number
  review_remark: string
  reviewed_at?: string
  created_at: string
}

export type ClientLiveCategory = {
  id: number
  /** 0 = top-level (L1) */
  parent_id: number
  name: string
  sort: number
  children?: ClientLiveCategory[]
}

export type ClientLiveRoomListItem = {
  id: number
  title: string
  cover: string
  category_id: number
  category_name: string
  sub_category_id: number
  sub_category_name: string
  streamer_user_id: number
  streamer_str_id: string
  streamer_nickname: string
  streamer_avatar: string
  started_at?: string
}

export type ClientLiveRoomDetail = {
  id: number
  title: string
  cover: string
  notice: string
  category_id: number
  category_name: string
  sub_category_id: number
  sub_category_name: string
  status: number
  streamer_user_id: number
  streamer_str_id: string
  streamer_nickname: string
  streamer_avatar: string
  play_hls_url: string
  play_flv_url: string
  /** Unix seconds. Absent when the play URL is not signed. */
  play_url_expires_at?: number
  started_at?: string
}

export type ClientMyLiveRoom = {
  id: number
  category_id: number
  category_name: string
  sub_category_id: number
  sub_category_name: string
  title: string
  cover: string
  notice: string
  status: number
  stream_key: string
  push_server: string
  /** Unix seconds. Absent when the push key is not signed. */
  push_expires_at?: number
  current_session_id?: number
  started_at?: string
  ended_at?: string
}

export type UpdateMyLiveRoomRequest = {
  title?: string
  cover?: string
  notice?: string
  category_id?: number
  sub_category_id?: number
}

export type StartLiveRequest = {
  category_id?: number
  sub_category_id?: number
  title?: string
}

export type StartLiveResponse = {
  room_id: number
  session_id: number
  status: number
  push_server: string
  stream_key: string
  /** Unix seconds. Absent when the push key is not signed. */
  push_expires_at?: number
  started_at: string
}

export type CreateLiveApplyRequest = {
  reason: string
  contact: string
}

export type LoginHistoryItem = {
  id: number
  ip: string
  user_agent: string
  status: number
  created_at: string
}

export type UserLoginResult = {
  access_token: string
  refresh_token: string
  token_type: string
  expires_in: number
  refresh_expires_in: number
  user: UserProfile
}

export type RefreshTokenResult = {
  access_token: string
  refresh_token: string
  token_type: string
  expires_in: number
  refresh_expires_in: number
}

/** 验证码类型：图像码或行为码 */
export type CaptchaType =
  | 'image'
  | 'click_text'
  | 'click_shape'
  | 'slide'
  | 'drag'
  | 'rotate'

export type CaptchaResult = {
  id: string
  type: CaptchaType
  master_image: string
  thumb_image?: string
  thumb_x?: number
  thumb_y?: number
  thumb_width?: number
  thumb_height?: number
  /** 兼容旧字段：等同 master_image */
  image: string
  expires_in: number
}

export type CaptchaPoint = { x: number; y: number }

/** 行为验证码原始交互结果（可能含移动端浮点） */
export type CaptchaRawAnswer =
  | { kind: 'click'; dots: CaptchaPoint[] }
  | { kind: 'point'; x: number; y: number }
  | { kind: 'rotate'; angle: number }
  | { kind: 'image'; text: string }

/** 将坐标/角度格式化为整数后再序列化，避免移动端超长小数。 */
export function formatCaptchaAnswer(raw: CaptchaRawAnswer): string {
  const round = (n: number) => Math.round(Number(n) || 0)
  switch (raw.kind) {
    case 'click':
      return JSON.stringify({
        dots: raw.dots.map((d) => ({ x: round(d.x), y: round(d.y) })),
      })
    case 'point':
      return JSON.stringify({ x: round(raw.x), y: round(raw.y) })
    case 'rotate':
      return JSON.stringify({ angle: round(raw.angle) })
    case 'image':
      return raw.text.trim()
  }
}

export type FavoriteItem = {
  video_id: number
  title: string
  cover: string
  year: number
  rating: number
  category_name: string
  created_at: string
}

export type FavoriteCheckResult = {
  favorited: boolean
}

export type RatingResult = {
  my_score: number
  rating: number
  rating_count: number
}

export type HistoryItem = {
  video_id: number
  title: string
  cover: string
  year: string
  category_name: string
  play_source_id: number
  episode_id: number
  progress: number
  duration: number
  last_played_at: string
}

export type CommentItem = {
  id: number
  video_id: number
  user_id: number
  nickname: string
  avatar: string
  parent_id: number
  content: string
  like_count: number
  dislike_count: number
  my_vote?: 1 | -1 | 0
  reply_count?: number
  replies?: CommentItem[]
  created_at: string
}

export type AdminCommentItem = {
  id: number
  video_id: number
  video_title: string
  content: string
  user_id: number
  nickname: string
  status: number
  like_count: number
  dislike_count: number
  parent_id: number
  created_at: string
}

export type AdminCommentParentItem = {
  id: number
  user_id: number
  nickname: string
  parent_id: number
  content: string
  created_at: string
}

export type BatchUpdatePreviewResult = {
  matched_rows: number
}

export type BatchUpdateExecuteResult = {
  updated_rows: number
}

export * from './validation'
