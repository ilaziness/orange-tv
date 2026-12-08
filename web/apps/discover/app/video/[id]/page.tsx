import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import type { NamedItem } from '@orange-tv/shared'
import { AlertCircleIcon, FilmIcon } from 'lucide-react'
import { JsonLd } from '@/components/JsonLd'
import { VideoGrid } from '@/components/common/VideoGrid'
import { CommentPanel } from '@/components/video/CommentPanel'
import { FavoriteButton } from '@/components/video/FavoriteButton'
import { RatingStars } from '@/components/video/RatingStars'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { getVideoPageData } from '@/lib/cached'
import { breadcrumbJsonLd, buildPageMetadata, videoJsonLd } from '@/lib/seo'
import { parseRouteId } from '@/lib/search-params'
import { getCategories, getPublicSiteContext } from '@/lib/server-data'
import { categoryVideosHref, namedItemHref, resolveCategoryPath } from '@/lib/video-list'

function absoluteUrl(base: string, path: string): string {
  if (!path) return base
  if (/^https?:\/\//i.test(path)) return path
  if (!base) return path
  const root = base.replace(/\/$/, '')
  return `${root}${path.startsWith('/') ? path : `/${path}`}`
}

function NamedLinks({
  label,
  items,
  kind,
}: {
  label: string
  items: NamedItem[] | undefined
  kind: 'director' | 'actor' | 'tag'
}) {
  if (!items?.length) {
    return (
      <p>
        <span className="text-muted-foreground">{label}: </span>
        暂无
      </p>
    )
  }
  return (
    <p>
      <span className="text-muted-foreground">{label}: </span>
      {items.map((item, index) => (
        <span key={item.id}>
          {index > 0 ? '、' : null}
          <Link href={namedItemHref(kind, item)} className="hover:text-primary">
            {item.name}
          </Link>
        </span>
      ))}
    </p>
  )
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const site = await getPublicSiteContext()
  const id = parseRouteId((await params).id)
  if (!id) {
    return buildPageMetadata({
      title: '影视详情',
      siteName: site.name,
      path: '/video',
      seo: site.seo,
      noindex: true,
    })
  }
  const data = await getVideoPageData(id)
  if (!data.detail && !data.error) notFound()
  return buildPageMetadata({
    title: data.detail?.title || '影视详情',
    siteName: site.name,
    description: data.detail?.description || site.description,
    keywords: site.seo_keywords,
    image: data.detail?.cover || undefined,
    path: `/video/${id}`,
    type: 'video.movie',
    seo: site.seo,
    noindex: Boolean(data.error),
  })
}

async function VideoDetail({ params }: { params: Promise<{ id: string }> }) {
  const id = parseRouteId((await params).id)
  if (!id) notFound()
  const [site, categories, data] = await Promise.all([
    getPublicSiteContext(),
    getCategories(),
    getVideoPageData(id),
  ])

  if (data.error) {
    return (
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertTitle>加载失败</AlertTitle>
        <AlertDescription>{data.error}</AlertDescription>
      </Alert>
    )
  }

  if (!data.detail) notFound()

  const detail = data.detail
  const categoryPath = resolveCategoryPath(categories, detail.category_id)
  const pagePath = `/video/${id}`
  const pageUrl = absoluteUrl(site.seo.public_base_url, pagePath)
  const image = absoluteUrl(site.seo.public_base_url, detail.cover || '')

  return (
    <div className="flex flex-col gap-8">
      <JsonLd
        data={videoJsonLd({
          name: detail.title,
          description: detail.description,
          image: image || undefined,
          url: pageUrl,
          uploadDate: detail.release_date,
        })}
      />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: site.name, url: absoluteUrl(site.seo.public_base_url, '/') },
          { name: '影视', url: absoluteUrl(site.seo.public_base_url, '/videos') },
          { name: detail.title, url: pageUrl },
        ])}
      />
      <div className="flex flex-col gap-6 md:flex-row">
        <div className="relative flex aspect-2/3 w-40 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted shadow-lg md:w-56">
          {detail.cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={detail.cover} alt={detail.title} className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <FilmIcon className="size-16 text-muted-foreground/40" />
          )}
        </div>
        <div className="flex max-w-4xl flex-1 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">{detail.title}</h1>
            <FavoriteButton videoId={id} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {detail.year ? <Badge variant="secondary">{detail.year}</Badge> : null}
            {detail.region ? <Badge variant="secondary">{detail.region}</Badge> : null}
            {detail.language ? <Badge variant="secondary">{detail.language}</Badge> : null}
          </div>
          <RatingStars
            videoId={id}
            rating={detail.rating}
            ratingCount={detail.rating_count}
            enabled={site.feature.rating_enabled}
          />
          <div className="flex flex-col gap-1 text-sm">
            {categoryPath.primary ? (
              <p>
                <span className="text-muted-foreground">分类: </span>
                <Link href={categoryVideosHref(categoryPath.primary.id)} className="hover:text-primary">
                  {categoryPath.primary.name}
                </Link>
                {categoryPath.secondary ? (
                  <>
                    {' / '}
                    <Link
                      href={categoryVideosHref(categoryPath.primary.id, categoryPath.secondary.id)}
                      className="hover:text-primary"
                    >
                      {categoryPath.secondary.name}
                    </Link>
                  </>
                ) : null}
              </p>
            ) : null}
            {detail.subtitle ? (
              <p>
                <span className="text-muted-foreground">别名: </span>
                {detail.subtitle}
              </p>
            ) : null}
            <NamedLinks label="类型" items={detail.tags} kind="tag" />
            <NamedLinks label="导演" items={detail.directors} kind="director" />
            <NamedLinks label="主演" items={detail.actors} kind="actor" />
          </div>
          <p className="text-sm leading-relaxed whitespace-pre-wrap">
            <span className="text-muted-foreground">剧情简介：</span>
            {detail.description || '暂无简介'}
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>播放源</CardTitle>
        </CardHeader>
        <CardContent>
          {detail.sources?.length ? (
            <div className="flex flex-col gap-4">
              {detail.sources.map((source) => (
                <div key={source.id} className="flex flex-col gap-2">
                  <p className="text-sm font-medium">{source.name}</p>
                  <div className="flex flex-wrap gap-2">
                    {source.episodes.map((ep) => (
                      <Button
                        key={ep.id}
                        variant="outline"
                        size="sm"
                        nativeButton={false}
                        render={<Link href={`/play/${id}/${source.id}/${ep.id}`} />}
                      >
                        {ep.title || `第${ep.episode}集`}
                      </Button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>暂无播放源</EmptyTitle>
              </EmptyHeader>
            </Empty>
          )}
        </CardContent>
      </Card>

      {site.feature.comment_enabled ? (
        <div className="flex flex-col gap-3">
          {data.commentsError ? (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertTitle>评论加载失败</AlertTitle>
              <AlertDescription>{data.commentsError}</AlertDescription>
            </Alert>
          ) : null}
          <CommentPanel
            key={id}
            videoId={id}
            initialComments={data.comments}
            initialTotal={data.commentTotal}
            commentReview={site.feature.comment_review}
          />
        </div>
      ) : null}

      {data.relatedError ? (
        <section className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">相关推荐</h2>
          <Alert variant="destructive">
            <AlertCircleIcon />
            <AlertTitle>相关推荐加载失败</AlertTitle>
            <AlertDescription>{data.relatedError}</AlertDescription>
          </Alert>
        </section>
      ) : data.related.length ? (
        <section className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">相关推荐</h2>
          <VideoGrid items={data.related} />
        </section>
      ) : null}
    </div>
  )
}

export default function VideoPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<VideoGrid items={[]} loading />}>
      <VideoDetail params={params} />
    </Suspense>
  )
}
