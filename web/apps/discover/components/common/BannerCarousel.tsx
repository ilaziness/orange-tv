'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import type { ClientBanner } from '@orange-tv/shared'
import { ChevronLeftIcon, ChevronRightIcon, PlayIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

function safeBannerHref(link: string): string | null {
  const value = link.trim()
  if (!value) return null
  if (value.startsWith('/') && !value.startsWith('//')) return value
  try {
    const url = new URL(value)
    if (url.protocol === 'http:' || url.protocol === 'https:') return url.href
  } catch {
    return null
  }
  return null
}

export function BannerCarousel({ banners }: { banners: ClientBanner[] }) {
  const [bannerIdx, setBannerIdx] = useState(0)

  useEffect(() => {
    if (banners.length <= 1) return
    const timer = setInterval(() => setBannerIdx((i) => (i + 1) % banners.length), 5000)
    return () => clearInterval(timer)
  }, [banners.length])

  if (!banners.length) return null
  const active = banners[bannerIdx] ?? banners[0]
  const detailHref = active.link ? safeBannerHref(active.link) : null
  const goPrev = () => setBannerIdx((i) => (i - 1 + banners.length) % banners.length)
  const goNext = () => setBannerIdx((i) => (i + 1) % banners.length)

  return (
    <section className="group relative aspect-24/9 w-full overflow-hidden rounded-2xl border border-border bg-background shadow-sm">
      {banners.map((banner, i) => (
        <div
          key={banner.id}
          className={cn(
            'absolute inset-0 transition-opacity duration-700 ease-in-out',
            i === bannerIdx ? 'opacity-100' : 'pointer-events-none opacity-0',
          )}
        >
          {banner.cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={banner.cover} alt={banner.title} className="h-full w-full object-cover" />
          ) : (
            <div className="h-full w-full bg-muted" />
          )}
        </div>
      ))}

      <div className="absolute inset-0 flex flex-col justify-end bg-linear-to-t from-background/90 via-background/20 to-transparent p-6 md:p-10">
        <div className={cn('flex max-w-2xl flex-col gap-4', banners.length > 1 && 'max-md:pb-12')}>
          <h1 className="text-3xl font-bold tracking-tight text-foreground md:text-4xl lg:text-5xl">
            {active.title}
          </h1>
          <div className="flex flex-wrap gap-3">
            {active.video_id ? (
              <Button
                nativeButton={false}
                size="lg"
                render={<Link href={`/video/${active.video_id}`} />}
              >
                <PlayIcon data-icon="inline-start" />
                立即播放
              </Button>
            ) : null}
            {detailHref ? (
              <Button
                nativeButton={false}
                variant="secondary"
                size="lg"
                render={<a href={detailHref} />}
              >
                查看详情
              </Button>
            ) : null}
          </div>
        </div>

        {banners.length > 1 ? (
          <>
            <Button
              type="button"
              variant="outline"
              size="icon-lg"
              className="absolute top-1/2 left-4 z-10 -translate-y-1/2 opacity-0 shadow-sm group-hover:opacity-100"
              aria-label="上一个"
              onClick={goPrev}
            >
              <ChevronLeftIcon />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon-lg"
              className="absolute top-1/2 right-4 z-10 -translate-y-1/2 opacity-0 shadow-sm group-hover:opacity-100"
              aria-label="下一个"
              onClick={goNext}
            >
              <ChevronRightIcon />
            </Button>
            <div className="absolute right-4 bottom-4 z-10 flex gap-2 md:right-6 md:bottom-6">
              {banners.map((banner, i) => (
                <button
                  key={banner.id}
                  type="button"
                  className={cn(
                    'h-10 w-16 cursor-pointer overflow-hidden rounded-md border-2 transition-all duration-300 md:h-14 md:w-24',
                    i === bannerIdx
                      ? 'border-primary opacity-100 ring-1 ring-primary/40'
                      : 'border-muted-foreground/40 opacity-70 hover:border-muted-foreground/70 hover:opacity-100',
                  )}
                  onClick={() => setBannerIdx(i)}
                  aria-label={banner.title || `Banner ${i + 1}`}
                  aria-current={i === bannerIdx ? 'true' : undefined}
                >
                  {banner.cover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={banner.cover} alt="" className="h-full w-full object-cover" draggable={false} />
                  ) : (
                    <div className="h-full w-full bg-muted" />
                  )}
                </button>
              ))}
            </div>
          </>
        ) : null}
      </div>
    </section>
  )
}
