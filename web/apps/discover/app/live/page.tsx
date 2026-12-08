import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { formatLiveCategoryName } from '@orange-tv/shared'
import { AlertCircleIcon, ChevronLeftIcon, ChevronRightIcon, RadioIcon } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { getLiveList } from '@/lib/cached'
import { buildPageMetadata } from '@/lib/seo'
import { readPositiveInt, type SearchParams } from '@/lib/search-params'
import { getPublicSiteContext } from '@/lib/server-data'
import type { ClientLiveRoomListItem } from '@orange-tv/shared'

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}): Promise<Metadata> {
  const sp = await searchParams
  const site = await getPublicSiteContext()
  const categoryId = readPositiveInt(sp, 'category_id')
  return buildPageMetadata({
    title: '直播',
    siteName: site.name,
    description: site.description || '正在直播',
    keywords: site.seo_keywords,
    path: categoryId ? `/live?category_id=${categoryId}` : '/live',
    seo: site.seo,
  })
}

function hrefFor(categoryId: number, page: number): string {
  const params = new URLSearchParams()
  if (categoryId > 0) params.set('category_id', String(categoryId))
  if (page > 1) params.set('page', String(page))
  const qs = params.toString()
  return qs ? `/live?${qs}` : '/live'
}

function RoomCard({ item }: { item: ClientLiveRoomListItem }) {
  const nickname = item.streamer_nickname || item.streamer_str_id || '主播'
  const category = formatLiveCategoryName(item.category_name, item.sub_category_name)
  return (
    <Link href={`/live/${item.id}`} className="block">
      <Card className="gap-0 overflow-hidden pt-0 pb-2 transition-all hover:ring-primary/40">
        <div className="relative flex aspect-video items-center justify-center bg-muted">
          {item.cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.cover} alt={item.title} className="absolute inset-0 size-full object-cover" />
          ) : (
            <RadioIcon className="size-10 text-muted-foreground/40" />
          )}
          <Badge variant="destructive" className="absolute top-2 left-2">
            直播中
          </Badge>
        </div>
        <div className="flex flex-col gap-2 p-2">
          <h3 className="truncate text-sm font-medium">{item.title || '未命名直播间'}</h3>
          <div className="flex items-center gap-2">
            <Avatar size="sm">
              {item.streamer_avatar ? <AvatarImage src={item.streamer_avatar} alt="" /> : null}
              <AvatarFallback>{(nickname[0] || 'L').toUpperCase()}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate text-xs text-muted-foreground">{nickname}</p>
              {category ? <p className="truncate text-xs text-muted-foreground">{category}</p> : null}
            </div>
          </div>
        </div>
      </Card>
    </Link>
  )
}

async function LiveList({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams
  const categoryId = readPositiveInt(sp, 'category_id')
  const page = readPositiveInt(sp, 'page', 10_000) || 1
  const data = await getLiveList(categoryId, page)
  const hasPrev = page > 1
  const hasNext = page * data.pageSize < data.total

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-lg font-semibold">直播</h1>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={categoryId ? 'outline' : 'default'} nativeButton={false} render={<Link href="/live" />}>
          全部
        </Button>
        {data.categories.map((cat) => (
          <Button
            key={cat.id}
            size="sm"
            variant={categoryId === cat.id ? 'default' : 'outline'}
            nativeButton={false}
            render={<Link href={hrefFor(cat.id, 1)} />}
          >
            {cat.name}
          </Button>
        ))}
      </div>
      {data.error ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>加载失败</AlertTitle>
          <AlertDescription>{data.error}</AlertDescription>
        </Alert>
      ) : null}
      {!data.rooms.length && !data.error ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>暂无直播</EmptyTitle>
            <EmptyDescription>当前没有正在直播的房间</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {data.rooms.map((room) => (
            <RoomCard key={room.id} item={room} />
          ))}
        </div>
      )}
      {hasPrev || hasNext ? (
        <div className="flex items-center justify-center gap-4">
          {hasPrev ? (
            <Button size="sm" variant="outline" nativeButton={false} render={<Link href={hrefFor(categoryId, page - 1)} />}>
              <ChevronLeftIcon data-icon="inline-start" />
              上一页
            </Button>
          ) : (
            <Button size="sm" variant="outline" disabled>
              上一页
            </Button>
          )}
          <span className="text-sm text-muted-foreground">第 {page} 页</span>
          {hasNext ? (
            <Button size="sm" variant="outline" nativeButton={false} render={<Link href={hrefFor(categoryId, page + 1)} />}>
              下一页
              <ChevronRightIcon data-icon="inline-end" />
            </Button>
          ) : (
            <Button size="sm" variant="outline" disabled>
              下一页
            </Button>
          )}
        </div>
      ) : null}
    </div>
  )
}

export default function LivePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <Suspense
      fallback={
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="aspect-video w-full rounded-xl" />
          ))}
        </div>
      }
    >
      <LiveList searchParams={searchParams} />
    </Suspense>
  )
}
