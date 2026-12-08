import { cacheLife } from 'next/cache'
import {
  ApiError,
  type ClientBanner,
  type ClientLiveCategory,
  type ClientLiveRoomListItem,
  type ClientLiveTVChannel,
  type ClientVideoDetail,
  type ClientVideoListItem,
  type CommentItem,
} from '@orange-tv/shared'
import { clientApi, errorMessage } from '@/lib/api'
import { ensureServerApiOrigin } from '@/lib/api-origin'
import { getCategories } from '@/lib/server-data'
import type { VideoFilters } from '@/lib/video-list'

const SECTION_SIZE = 32
const LIST_PAGE_SIZE = 24
const LIVE_PAGE_SIZE = 24

// Outages revalidate on the next request. Expire stays at the prerender minimum.
const OUTAGE_CACHE = { stale: 300, revalidate: 1, expire: 360 }

export type HomeSection = {
  id: number
  name: string
  items: ClientVideoListItem[]
  error: string
}

export type HomeData = {
  banners: ClientBanner[]
  hot: ClientVideoListItem[]
  latest: ClientVideoListItem[]
  sections: HomeSection[]
  error: string
  hotError: string
  latestError: string
}

export type VideoListData = {
  videos: ClientVideoListItem[]
  total: number
  pageSize: number
  error: string
}

export type VideoPageData = {
  detail: ClientVideoDetail | null
  related: ClientVideoListItem[]
  comments: CommentItem[]
  commentTotal: number
  error: string
  relatedError: string
  commentsError: string
}

export type LiveListData = {
  categories: ClientLiveCategory[]
  rooms: ClientLiveRoomListItem[]
  total: number
  pageSize: number
  error: string
}

export type LiveTvData = {
  channels: ClientLiveTVChannel[]
  error: string
}

async function loadVideoList(
  query: Record<string, string | number | undefined>,
): Promise<ClientVideoListItem[]> {
  const res = await clientApi.videos(query)
  return res.data?.list || []
}

export async function getHomeData(): Promise<HomeData> {
  'use cache'
  ensureServerApiOrigin()
  const categories = await getCategories()
  const roots = categories.slice().sort((a, b) => a.sort_order - b.sort_order)

  const bannersTask = clientApi
    .banners()
    .then((res) => ({ items: res.data || [], error: '' }))
    .catch((err: unknown) => ({ items: [] as ClientBanner[], error: errorMessage(err) }))
  const hotTask = loadVideoList({
    page: 1,
    page_size: SECTION_SIZE,
    sort: 'rating_desc',
  })
    .then((items) => ({ items, error: '' }))
    .catch((err: unknown) => ({ items: [] as ClientVideoListItem[], error: errorMessage(err) }))
  const latestTask = loadVideoList({
    page: 1,
    page_size: SECTION_SIZE,
    sort: 'created_at_desc',
  })
    .then((items) => ({ items, error: '' }))
    .catch((err: unknown) => ({ items: [] as ClientVideoListItem[], error: errorMessage(err) }))
  const sectionTask = Promise.all(
    roots.map(async (root) => {
      try {
        const items = await loadVideoList({
          page: 1,
          page_size: SECTION_SIZE,
          parent_category_id: root.id,
          sort: 'created_at_desc',
        })
        return { id: root.id, name: root.name, items, error: '' }
      } catch (err) {
        return { id: root.id, name: root.name, items: [], error: errorMessage(err) }
      }
    }),
  )

  const [banners, hot, latest, sections] = await Promise.all([
    bannersTask,
    hotTask,
    latestTask,
    sectionTask,
  ])
  const failureMessage =
    hot.error || latest.error || banners.error || sections.find((section) => section.error)?.error || ''
  const hasContent =
    banners.items.length > 0 ||
    hot.items.length > 0 ||
    latest.items.length > 0 ||
    sections.some((section) => section.items.length > 0)
  const fullyFailed = !hasContent && Boolean(hot.error) && Boolean(latest.error)
  // Don't keep a total outage on the minutes profile. Expire stays at the
  // prerender minimum; revalidate so the next request tries again.
  if (fullyFailed) cacheLife(OUTAGE_CACHE)
  else cacheLife('minutes')
  return {
    banners: banners.items,
    hot: hot.items,
    latest: latest.items,
    sections,
    error: fullyFailed ? failureMessage : '',
    hotError: fullyFailed ? '' : hot.error,
    latestError: fullyFailed ? '' : latest.error,
  }
}

export async function getVideoList(filters: VideoFilters): Promise<VideoListData> {
  'use cache'
  ensureServerApiOrigin()
  const query: Record<string, string | number | undefined> = {
    page: filters.page,
    page_size: LIST_PAGE_SIZE,
    parent_category_id: filters.parentCategoryId || undefined,
    category_id: filters.categoryId || undefined,
    year_start: filters.yearStart || undefined,
    year_end: filters.yearEnd || undefined,
    region: filters.region || undefined,
    director_id: filters.directorId || undefined,
    actor_id: filters.actorId || undefined,
    tag_id: filters.tagId || undefined,
  }
  try {
    const res = filters.keyword
      ? await clientApi.search(filters.keyword, filters.page, query)
      : await clientApi.videos(query)
    cacheLife('minutes')
    return {
      videos: res.data?.list || [],
      total: res.data?.total || 0,
      pageSize: LIST_PAGE_SIZE,
      error: '',
    }
  } catch (err) {
    cacheLife(OUTAGE_CACHE)
    return { videos: [], total: 0, pageSize: LIST_PAGE_SIZE, error: errorMessage(err) }
  }
}

function isMissingVideo(err: unknown): boolean {
  return err instanceof ApiError && (err.httpStatus === 404 || err.code === 4000010)
}

function emptyVideoPage(error = ''): VideoPageData {
  return {
    detail: null,
    related: [],
    comments: [],
    commentTotal: 0,
    error,
    relatedError: '',
    commentsError: '',
  }
}

export async function getVideoPageData(id: number): Promise<VideoPageData> {
  'use cache'
  ensureServerApiOrigin()
  let detail: ClientVideoDetail | null = null
  try {
    const detailRes = await clientApi.video(id)
    detail = detailRes.data || null
  } catch (err) {
    if (isMissingVideo(err)) {
      cacheLife('minutes')
      return emptyVideoPage()
    }
    cacheLife(OUTAGE_CACHE)
    return emptyVideoPage(errorMessage(err))
  }
  if (!detail) {
    cacheLife('minutes')
    return emptyVideoPage()
  }

  const [related, comments] = await Promise.all([
    clientApi
      .related(id, 8)
      .then((res) => ({ items: res.data || [], error: '' }))
      .catch((err: unknown) => ({ items: [] as ClientVideoListItem[], error: errorMessage(err) })),
    clientApi
      .listComments(id, 1)
      .then((res) => ({
        list: res.data?.list || [],
        total: res.data?.total || 0,
        error: '',
      }))
      .catch((err: unknown) => ({
        list: [] as CommentItem[],
        total: 0,
        error: errorMessage(err),
      })),
  ])

  cacheLife('minutes')
  return {
    detail,
    related: related.items,
    comments: comments.list,
    commentTotal: comments.total,
    error: '',
    relatedError: related.error,
    commentsError: comments.error,
  }
}

export async function getLiveList(categoryId: number, page: number): Promise<LiveListData> {
  'use cache'
  ensureServerApiOrigin()
  try {
    const [catRes, roomRes] = await Promise.all([
      clientApi.liveCategories(),
      clientApi.liveRooms({
        page,
        page_size: LIVE_PAGE_SIZE,
        category_id: categoryId || undefined,
      }),
    ])
    cacheLife('minutes')
    return {
      categories: catRes.data || [],
      rooms: roomRes.data?.list || [],
      total: roomRes.data?.total || 0,
      pageSize: LIVE_PAGE_SIZE,
      error: '',
    }
  } catch (err) {
    cacheLife(OUTAGE_CACHE)
    return { categories: [], rooms: [], total: 0, pageSize: LIVE_PAGE_SIZE, error: errorMessage(err) }
  }
}

export async function getLiveTvChannels(): Promise<LiveTvData> {
  'use cache'
  ensureServerApiOrigin()
  try {
    const res = await clientApi.livetv()
    const list = (res.data?.list || []).slice().sort((a, b) => a.sort_order - b.sort_order)
    cacheLife('minutes')
    return { channels: list, error: '' }
  } catch (err) {
    cacheLife(OUTAGE_CACHE)
    return { channels: [], error: errorMessage(err) }
  }
}
