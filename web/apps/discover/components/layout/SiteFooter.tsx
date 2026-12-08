import type { PublicSiteContext } from '@/lib/server-data'
import { FilmIcon } from 'lucide-react'
import { pageShellClass } from '@/components/layout/page-shell'
import { cn } from '@/lib/utils'

export function SiteFooter({ site }: { site: PublicSiteContext }) {
  return (
    <footer className="border-t border-border py-6">
      <div
        className={cn(
          pageShellClass,
          'flex flex-col items-center gap-1 text-center text-sm text-muted-foreground',
        )}
      >
        {site.copyright ? <p>{site.copyright}</p> : null}
        {site.icp ? <p>{site.icp}</p> : null}
        {!site.copyright && !site.icp ? (
          <p className="flex items-center gap-1">
            <FilmIcon className="size-4" />
            {site.name}
          </p>
        ) : null}
      </div>
    </footer>
  )
}
