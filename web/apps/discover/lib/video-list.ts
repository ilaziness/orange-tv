import type { ClientCategory, NamedItem } from '@orange-tv/shared'
import { sanitizeSearchInput } from '@orange-tv/shared'
import { readParam, readPositiveInt, type SearchParams } from '@/lib/search-params'

export type VideoFilters = {
  parentCategoryId: number
  categoryId: number
  yearStart: number
  yearEnd: number
  region: string
  keyword: string
  directorId: number
  directorName: string
  actorId: number
  actorName: string
  tagId: number
  tagName: string
  page: number
}

export type CategoryPath = {
  primary?: { id: number; name: string }
  secondary?: { id: number; name: string }
}

const CURRENT_YEAR = 2100

function readYear(sp: SearchParams, key: string): number {
  const year = readPositiveInt(sp, key, CURRENT_YEAR)
  if (year !== 0 && year < 1900) return 0
  return year
}

function readName(sp: SearchParams, key: string): string {
  return readParam(sp, key).slice(0, 50)
}

export function parseVideoFilters(sp: SearchParams): VideoFilters {
  let yearStart = readYear(sp, 'year_start')
  let yearEnd = readYear(sp, 'year_end')
  if (yearStart && yearEnd && yearEnd < yearStart) {
    const swap = yearStart
    yearStart = yearEnd
    yearEnd = swap
  }
  const page = readPositiveInt(sp, 'page', 10_000) || 1
  return {
    parentCategoryId: readPositiveInt(sp, 'parent_category_id'),
    categoryId: readPositiveInt(sp, 'category_id'),
    yearStart,
    yearEnd,
    region: readParam(sp, 'region').slice(0, 32),
    keyword: sanitizeSearchInput(readParam(sp, 'keyword')),
    directorId: readPositiveInt(sp, 'director_id'),
    directorName: readName(sp, 'director_name'),
    actorId: readPositiveInt(sp, 'actor_id'),
    actorName: readName(sp, 'actor_name'),
    tagId: readPositiveInt(sp, 'tag_id'),
    tagName: readName(sp, 'tag_name'),
    page,
  }
}

export function videosHref(filters: VideoFilters): string {
  const params = new URLSearchParams()
  const set = (key: string, value: string | number) => {
    if (value === '' || value === 0) return
    params.set(key, String(value))
  }
  set('parent_category_id', filters.parentCategoryId)
  set('category_id', filters.categoryId)
  set('year_start', filters.yearStart)
  set('year_end', filters.yearEnd)
  set('region', filters.region)
  set('keyword', filters.keyword)
  set('director_id', filters.directorId)
  set('director_name', filters.directorName)
  set('actor_id', filters.actorId)
  set('actor_name', filters.actorName)
  set('tag_id', filters.tagId)
  set('tag_name', filters.tagName)
  if (filters.page > 1) params.set('page', String(filters.page))
  const qs = params.toString()
  return qs ? `/videos?${qs}` : '/videos'
}

export function namedItemHref(kind: 'director' | 'actor' | 'tag', item: NamedItem): string {
  const params = new URLSearchParams()
  params.set(`${kind}_id`, String(item.id))
  params.set(`${kind}_name`, item.name.trim().slice(0, 50))
  return `/videos?${params.toString()}`
}

export function categoryVideosHref(parentId: number, categoryId?: number): string {
  return videosHref({
    ...emptyFilters(),
    parentCategoryId: parentId,
    categoryId: categoryId && categoryId > 0 ? categoryId : 0,
  })
}

export function resolveCategoryPath(categories: ClientCategory[], categoryId: number): CategoryPath {
  if (!categoryId || categoryId <= 0) return {}
  for (const root of categories) {
    if (root.id === categoryId) return { primary: { id: root.id, name: root.name } }
    for (const child of root.children || []) {
      if (child.id === categoryId) {
        return {
          primary: { id: root.id, name: root.name },
          secondary: { id: child.id, name: child.name },
        }
      }
    }
  }
  return {}
}

export function listTitle(filters: VideoFilters, categories: ClientCategory[]): string {
  if (filters.keyword) return `搜索：${filters.keyword}`
  if (filters.directorId) return filters.directorName ? `导演：${filters.directorName}` : '导演的影视列表'
  if (filters.actorId) return filters.actorName ? `主演：${filters.actorName}` : '主演的影视列表'
  if (filters.tagId) return filters.tagName ? `类型：${filters.tagName}` : '类型影视列表'
  const path = filters.categoryId
    ? resolveCategoryPath(categories, filters.categoryId)
    : resolveCategoryPath(categories, filters.parentCategoryId)
  return path.secondary?.name || path.primary?.name || '影视列表'
}

export function emptyFilters(): VideoFilters {
  return {
    parentCategoryId: 0,
    categoryId: 0,
    yearStart: 0,
    yearEnd: 0,
    region: '',
    keyword: '',
    directorId: 0,
    directorName: '',
    actorId: 0,
    actorName: '',
    tagId: 0,
    tagName: '',
    page: 1,
  }
}

export function shouldNoindexList(filters: VideoFilters): boolean {
  return Boolean(filters.keyword || filters.directorId || filters.actorId || filters.tagId)
}
