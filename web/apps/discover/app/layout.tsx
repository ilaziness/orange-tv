import type { Metadata } from 'next'
import Script from 'next/script'
import { AppProviders } from '@/components/providers/AppProviders'
import { SiteShell } from '@/components/layout/SiteShell'
import { getCategories, getPublicSiteContext } from '@/lib/server-data'
import './globals.css'

export async function generateMetadata(): Promise<Metadata> {
  const site = await getPublicSiteContext()
  const other: Record<string, string> = {}
  if (site.seo.google_site_verification) other['google-site-verification'] = site.seo.google_site_verification
  if (site.seo.baidu_site_verification) other['baidu-site-verification'] = site.seo.baidu_site_verification
  if (site.seo.bing_site_verification) other['msvalidate.01'] = site.seo.bing_site_verification
  return {
    title: { default: site.name, template: '%s' },
    description: site.description || site.name,
    other: Object.keys(other).length ? other : undefined,
  }
}

export default async function RootLayout({ children }: LayoutProps<'/'>) {
  const [site, categories] = await Promise.all([getPublicSiteContext(), getCategories()])

  return (
    <html lang="zh-CN" suppressHydrationWarning className="h-full antialiased">
      <head>
        <Script src="/config.js" strategy="beforeInteractive" />
      </head>
      <body className="min-h-full bg-background text-foreground">
        <AppProviders site={site}>
          <SiteShell site={site} categories={categories}>
            {children}
          </SiteShell>
        </AppProviders>
      </body>
    </html>
  )
}
