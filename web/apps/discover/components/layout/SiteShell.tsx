import { Suspense } from 'react'
import type { ClientCategory } from '@orange-tv/shared'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteHeader } from '@/components/layout/SiteHeader'
import { pageShellClass } from '@/components/layout/page-shell'
import type { PublicSiteContext } from '@/lib/server-data'
import { cn } from '@/lib/utils'

function HeaderFallback({ name }: { name: string }) {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95">
      <div className={cn(pageShellClass, 'flex h-14 items-center')}>
        <span className="text-base font-bold">{name}</span>
      </div>
    </header>
  )
}

export function SiteShell({
  site,
  categories,
  children,
}: {
  site: PublicSiteContext
  categories: ClientCategory[]
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <Suspense fallback={<HeaderFallback name={site.name} />}>
        <SiteHeader site={site} categories={categories} />
      </Suspense>
      <main className={cn(pageShellClass, 'flex-1 py-6')}>{children}</main>
      <SiteFooter site={site} />
    </div>
  )
}
