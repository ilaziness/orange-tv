import { cacheLife } from 'next/cache'
import type {
  ClientCategory,
  FeatureSettings,
  PublicSEOSettings,
  SiteSettings,
} from '@orange-tv/shared'
import { clientApi } from '@/lib/api'
import { ensureServerApiOrigin } from '@/lib/api-origin'

const DEFAULT_FEATURE: FeatureSettings = {
  livetv_enabled: false,
  live_enabled: false,
  comment_enabled: true,
  comment_review: true,
  rating_enabled: true,
}

const DEFAULT_SEO: PublicSEOSettings = {
  public_base_url: '',
  default_og_image: '',
  google_site_verification: '',
  baidu_site_verification: '',
  bing_site_verification: '',
}

export type PublicSiteContext = {
  name: string
  logo: string
  copyright: string
  icp: string
  seo_keywords: string
  description: string
  analytics_code: string
  feature: FeatureSettings
  seo: PublicSEOSettings
}

// Outages revalidate on the next request. Expire stays at the prerender minimum.
const OUTAGE_CACHE = { stale: 300, revalidate: 1, expire: 360 }

const DEFAULT_SITE: PublicSiteContext = {
  name: '小橘TV',
  logo: '/logo.png',
  copyright: '',
  icp: '',
  seo_keywords: '',
  description: '',
  analytics_code: '',
  feature: DEFAULT_FEATURE,
  seo: DEFAULT_SEO,
}

export async function getPublicSiteContext(): Promise<PublicSiteContext> {
  'use cache'
  ensureServerApiOrigin()
  try {
    const res = await clientApi.systemSettings(['site', 'feature', 'seo'])
    const data = res.data as Record<string, SiteSettings | FeatureSettings | PublicSEOSettings>
    const site = data.site as SiteSettings | undefined
    const feature = data.feature as FeatureSettings | undefined
    const seo = data.seo as PublicSEOSettings | undefined
    cacheLife('minutes')
    return {
      name: site?.name || DEFAULT_SITE.name,
      logo: site?.logo || DEFAULT_SITE.logo,
      copyright: site?.copyright || '',
      icp: site?.icp || '',
      seo_keywords: site?.seo_keywords || '',
      description: site?.description || '',
      analytics_code: site?.analytics_code || '',
      feature: { ...DEFAULT_FEATURE, ...feature },
      seo: {
        public_base_url: seo?.public_base_url || '',
        default_og_image: seo?.default_og_image || '',
        google_site_verification: seo?.google_site_verification || '',
        baidu_site_verification: seo?.baidu_site_verification || '',
        bing_site_verification: seo?.bing_site_verification || '',
      },
    }
  } catch {
    cacheLife(OUTAGE_CACHE)
    return DEFAULT_SITE
  }
}

export async function getCategories(): Promise<ClientCategory[]> {
  'use cache'
  ensureServerApiOrigin()
  try {
    const res = await clientApi.categories()
    cacheLife('minutes')
    return res.data || []
  } catch {
    cacheLife(OUTAGE_CACHE)
    return []
  }
}
