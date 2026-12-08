import type { Metadata } from 'next'
import { Suspense } from 'react'
import Link from 'next/link'
import type { ClientCategory } from '@orange-tv/shared'
import { AlertCircleIcon, ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { VideoGrid } from '@/components/common/VideoGrid'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { getVideoList } from '@/lib/cached'
import { buildPageMetadata } from '@/lib/seo'
import type { SearchParams } from '@/lib/search-params'
import { getCategories, getPublicSiteContext } from '@/lib/server-data'
import {
  listTitle,
  parseVideoFilters,
  shouldNoindexList,
  videosHref,
  type VideoFilters,
} from '@/lib/video-list'

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}): Promise<Metadata> {
  const filters = parseVideoFilters(await searchParams)
  const [site, categories] = await Promise.all([getPublicSiteContext(), getCategories()])
  const title = listTitle(filters, categories)
  const noindex = shouldNoindexList(filters)
  return buildPageMetadata({
    title,
    siteName: site.name,
    description: site.description,
    keywords: site.seo_keywords,
    path: noindex ? '/videos' : videosHref(filters),
    seo: site.seo,
    noindex,
  })
}

function chipClass(active: boolean): 'default' | 'outline' {
  return active ? 'default' : 'outline'
}

function CategoryBar({ filters, categories }: { filters: VideoFilters; categories: ClientCategory[] }) {
  const roots = categories.slice().sort((a, b) => a.sort_order - b.sort_order)
  const currentRoot = roots.find((c) => c.id === filters.parentCategoryId)
  const subs = (currentRoot?.children || []).slice().sort((a, b) => a.sort_order - b.sort_order)
  const withPatch = (patch: Partial<VideoFilters>) => videosHref({ ...filters, page: 1, ...patch })

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={chipClass(!filters.parentCategoryId && !filters.categoryId)}
          nativeButton={false}
          render={<Link href={withPatch({ parentCategoryId: 0, categoryId: 0 })} />}
        >
          全部
        </Button>
        {roots.map((root) => (
          <Button
            key={root.id}
            size="sm"
            variant={chipClass(filters.parentCategoryId === root.id)}
            nativeButton={false}
            render={<Link href={withPatch({ parentCategoryId: root.id, categoryId: 0 })} />}
          >
            {root.name}
          </Button>
        ))}
      </div>
      {subs.length ? (
        <div className="flex flex-wrap gap-2">
          {subs.map((sub) => (
            <Button
              key={sub.id}
              size="sm"
              variant={chipClass(filters.categoryId === sub.id)}
              nativeButton={false}
              render={
                <Link
                  href={withPatch({
                    parentCategoryId: currentRoot?.id || 0,
                    categoryId: sub.id,
                  })}
                />
              }
            >
              {sub.name}
            </Button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

async function VideosContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const filters = parseVideoFilters(await searchParams)
  const [categories, data] = await Promise.all([getCategories(), getVideoList(filters)])
  const title = listTitle(filters, categories)
  const hasPrev = filters.page > 1
  const hasNext = filters.page * data.pageSize < data.total

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-lg font-semibold break-words">{title}</h1>
      <CategoryBar filters={filters} categories={categories} />
      <form key={videosHref(filters)} action="/videos" method="get">
        {filters.parentCategoryId ? (
          <input type="hidden" name="parent_category_id" value={filters.parentCategoryId} />
        ) : null}
        {filters.categoryId ? <input type="hidden" name="category_id" value={filters.categoryId} /> : null}
        {filters.keyword ? <input type="hidden" name="keyword" value={filters.keyword} /> : null}
        {filters.directorId ? <input type="hidden" name="director_id" value={filters.directorId} /> : null}
        {filters.directorName ? <input type="hidden" name="director_name" value={filters.directorName} /> : null}
        {filters.actorId ? <input type="hidden" name="actor_id" value={filters.actorId} /> : null}
        {filters.actorName ? <input type="hidden" name="actor_name" value={filters.actorName} /> : null}
        {filters.tagId ? <input type="hidden" name="tag_id" value={filters.tagId} /> : null}
        {filters.tagName ? <input type="hidden" name="tag_name" value={filters.tagName} /> : null}
        <FieldGroup className="flex-row flex-wrap items-end gap-2">
          <Field className="w-40">
            <FieldLabel htmlFor="filter-region">地区</FieldLabel>
            <Input id="filter-region" name="region" defaultValue={filters.region} maxLength={32} />
          </Field>
          <Field className="w-28">
            <FieldLabel htmlFor="filter-year-start">起始年份</FieldLabel>
            <Input
              id="filter-year-start"
              name="year_start"
              defaultValue={filters.yearStart || ''}
              inputMode="numeric"
              maxLength={4}
            />
          </Field>
          <Field className="w-28">
            <FieldLabel htmlFor="filter-year-end">结束年份</FieldLabel>
            <Input
              id="filter-year-end"
              name="year_end"
              defaultValue={filters.yearEnd || ''}
              inputMode="numeric"
              maxLength={4}
            />
          </Field>
          <Button type="submit" size="sm" variant="outline">
            筛选
          </Button>
          <Button size="sm" variant="ghost" nativeButton={false} render={<Link href="/videos" />}>
            重置
          </Button>
        </FieldGroup>
      </form>

      {data.error ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>加载失败</AlertTitle>
          <AlertDescription>{data.error}</AlertDescription>
        </Alert>
      ) : null}

      {!data.videos.length && !data.error ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>暂无符合条件的影视</EmptyTitle>
            <EmptyDescription>试试调整筛选条件</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <VideoGrid items={data.videos} />
      )}

      {hasPrev || hasNext ? (
        <div className="flex items-center justify-center gap-4">
          {hasPrev ? (
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<Link href={videosHref({ ...filters, page: filters.page - 1 })} />}
            >
              <ChevronLeftIcon data-icon="inline-start" />
              上一页
            </Button>
          ) : (
            <Button variant="outline" size="sm" disabled>
              <ChevronLeftIcon data-icon="inline-start" />
              上一页
            </Button>
          )}
          <span className="text-sm text-muted-foreground">第 {filters.page} 页</span>
          {hasNext ? (
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<Link href={videosHref({ ...filters, page: filters.page + 1 })} />}
            >
              下一页
              <ChevronRightIcon data-icon="inline-end" />
            </Button>
          ) : (
            <Button variant="outline" size="sm" disabled>
              下一页
              <ChevronRightIcon data-icon="inline-end" />
            </Button>
          )}
        </div>
      ) : null}
    </div>
  )
}

export default function VideosPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <Suspense fallback={<VideoGrid items={[]} loading />}>
      <VideosContent searchParams={searchParams} />
    </Suspense>
  )
}
