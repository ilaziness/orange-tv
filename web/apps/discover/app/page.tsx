import type { Metadata } from 'next'
import Link from 'next/link'
import { AlertCircleIcon, ChevronRightIcon } from 'lucide-react'
import { BannerCarousel } from '@/components/common/BannerCarousel'
import { VideoGrid } from '@/components/common/VideoGrid'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Separator } from '@/components/ui/separator'
import { getHomeData, type HomeSection } from '@/lib/cached'
import { buildPageMetadata } from '@/lib/seo'
import { getPublicSiteContext } from '@/lib/server-data'

export async function generateMetadata(): Promise<Metadata> {
  const site = await getPublicSiteContext()
  return buildPageMetadata({
    title: '首页',
    siteName: site.name,
    description: site.description,
    keywords: site.seo_keywords,
    path: '/',
    seo: site.seo,
  })
}

function SectionHeader({ title, href }: { title: string; href?: string }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="h-5 w-1 shrink-0 rounded-full bg-primary" aria-hidden />
          <h2 className="text-lg font-semibold">{title}</h2>
        </div>
        {href ? (
          <Button variant="ghost" size="sm" nativeButton={false} render={<Link href={href} />}>
            查看更多
            <ChevronRightIcon data-icon="inline-end" />
          </Button>
        ) : null}
      </div>
      <Separator />
    </div>
  )
}

function SectionBody({ section }: { section: Pick<HomeSection, 'items' | 'error'> }) {
  if (section.error) {
    return (
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertTitle>加载失败</AlertTitle>
        <AlertDescription>{section.error}</AlertDescription>
      </Alert>
    )
  }
  if (!section.items.length) return null
  return <VideoGrid items={section.items} />
}

export default async function HomePage() {
  const data = await getHomeData()

  return (
    <div className="flex flex-col gap-10">
      {data.banners.length ? <BannerCarousel banners={data.banners} /> : null}
      {data.error ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>加载失败</AlertTitle>
          <AlertDescription>{data.error}</AlertDescription>
        </Alert>
      ) : (
        <>
          {data.hot.length || data.hotError ? (
            <section className="flex flex-col gap-4">
              <SectionHeader title="高分推荐" />
              <SectionBody section={{ items: data.hot, error: data.hotError }} />
            </section>
          ) : null}
          <section className="flex flex-col gap-4">
            <SectionHeader title="最新上架" />
            {data.latestError ? (
              <SectionBody section={{ items: data.latest, error: data.latestError }} />
            ) : data.latest.length ? (
              <VideoGrid items={data.latest} />
            ) : (
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>暂无上架影视</EmptyTitle>
                  <EmptyDescription>暂无最新上架视频</EmptyDescription>
                </EmptyHeader>
              </Empty>
            )}
          </section>
          {data.sections.map((section) => {
            if (!section.items.length && !section.error) return null
            return (
              <section key={section.id} className="flex flex-col gap-4">
                <SectionHeader title={section.name} href={`/videos?parent_category_id=${section.id}`} />
                <SectionBody section={section} />
              </section>
            )
          })}
        </>
      )}
    </div>
  )
}
