'use client'

import { useEffect } from 'react'
import { ThemeProvider } from 'next-themes'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { ensureClientApiOrigin } from '@/lib/api-origin'
import type { PublicSiteContext } from '@/lib/server-data'
import { useAuthStore } from '@/store/auth'
import { useSettingsStore } from '@/store/settings'

export function AppProviders({
  site,
  children,
}: {
  site: PublicSiteContext
  children: React.ReactNode
}) {
  const hydrate = useSettingsStore((s) => s.hydrate)
  const loadSettings = useSettingsStore((s) => s.loadSettings)
  const loadProfile = useAuthStore((s) => s.loadProfile)

  if (typeof window !== 'undefined') {
    ensureClientApiOrigin()
  }

  useEffect(() => {
    ensureClientApiOrigin()
    hydrate({
      name: site.name,
      logo: site.logo,
      copyright: site.copyright,
      icp: site.icp,
      seo_keywords: site.seo_keywords,
      description: site.description,
      analytics_code: site.analytics_code,
      feature: site.feature,
      seo: site.seo,
    })
    void loadSettings()
    void loadProfile()
  }, [hydrate, loadProfile, loadSettings, site])

  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
      <TooltipProvider>
        {children}
        <Toaster richColors />
      </TooltipProvider>
    </ThemeProvider>
  )
}
