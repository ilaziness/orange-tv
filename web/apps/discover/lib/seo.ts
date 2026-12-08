import type { Metadata } from 'next'
import type { PublicSEOSettings } from '@orange-tv/shared'

export type PageSeoInput = {
  title: string
  siteName: string
  description?: string
  keywords?: string
  image?: string
  path?: string
  type?: 'website' | 'video.movie' | 'video.tv_show' | 'article'
  noindex?: boolean
  seo?: PublicSEOSettings
}

export function truncateText(text: string | undefined, max = 160): string {
  const t = (text || '').replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  return t.slice(0, max - 1).trimEnd() + '…'
}

function openGraphFor(
  type: PageSeoInput['type'],
  title: string,
  description: string,
  url: string | undefined,
  image: string | undefined,
): Metadata['openGraph'] {
  const shared = {
    title,
    description,
    url,
    images: image ? [{ url: image }] : undefined,
    locale: 'zh_CN',
  }
  switch (type) {
    case 'article':
      return { ...shared, type: 'article' }
    case 'video.movie':
      return { ...shared, type: 'video.movie' }
    case 'video.tv_show':
      return { ...shared, type: 'video.tv_show' }
    default:
      return { ...shared, type: 'website' }
  }
}

function absoluteURL(base: string | undefined, pathOrURL: string | undefined): string | undefined {
  if (!pathOrURL) return undefined
  if (/^https?:\/\//i.test(pathOrURL)) return pathOrURL
  if (!base) return pathOrURL.startsWith('/') ? pathOrURL : undefined
  const root = base.replace(/\/$/, '')
  if (pathOrURL.startsWith('/')) return `${root}${pathOrURL}`
  return `${root}/${pathOrURL}`
}

export function buildPageMetadata(input: PageSeoInput): Metadata {
  const fullTitle = `${input.title} | ${input.siteName}`
  const description = truncateText(input.description || input.siteName)
  const base = input.seo?.public_base_url || undefined
  const image = absoluteURL(base, input.image || input.seo?.default_og_image)
  const url = absoluteURL(base, input.path || '/')
  const robots = input.noindex
    ? { index: false, follow: false }
    : { index: true, follow: true }

  const other: Record<string, string> = {}
  if (input.seo?.google_site_verification) {
    other['google-site-verification'] = input.seo.google_site_verification
  }
  if (input.seo?.baidu_site_verification) {
    other['baidu-site-verification'] = input.seo.baidu_site_verification
  }
  if (input.seo?.bing_site_verification) {
    other['msvalidate.01'] = input.seo.bing_site_verification
  }
  if (input.keywords) {
    other.keywords = input.keywords
  }

  return {
    title: fullTitle,
    description,
    robots,
    alternates: url ? { canonical: url } : undefined,
    openGraph: openGraphFor(input.type, fullTitle, description, url, image),
    twitter: {
      card: image ? 'summary_large_image' : 'summary',
      title: fullTitle,
      description,
      images: image ? [image] : undefined,
    },
    other: Object.keys(other).length ? other : undefined,
  }
}

export function videoJsonLd(opts: {
  name: string
  description?: string
  image?: string
  url?: string
  uploadDate?: string
}): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: opts.name,
    description: truncateText(opts.description || opts.name),
    thumbnailUrl: opts.image ? [opts.image] : undefined,
    uploadDate: opts.uploadDate,
    url: opts.url,
  }
}

export function breadcrumbJsonLd(items: Array<{ name: string; url: string }>): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  }
}
