import type { Metadata } from 'next'
import { AlertCircleIcon } from 'lucide-react'
import { LiveTVViewer } from '@/components/livetv/LiveTVViewer'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { getLiveTvChannels } from '@/lib/cached'
import { buildPageMetadata } from '@/lib/seo'
import { getPublicSiteContext } from '@/lib/server-data'

export async function generateMetadata(): Promise<Metadata> {
  const site = await getPublicSiteContext()
  return buildPageMetadata({
    title: '电视直播',
    siteName: site.name,
    description: site.description || '电视直播',
    keywords: site.seo_keywords,
    path: '/livetv',
    seo: site.seo,
  })
}

export default async function LiveTVPage() {
  const data = await getLiveTvChannels()
  if (data.error) {
    return (
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertTitle>加载失败</AlertTitle>
        <AlertDescription>{data.error}</AlertDescription>
      </Alert>
    )
  }
  if (!data.channels.length) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>暂无电视频道</EmptyTitle>
          <EmptyDescription>暂无可用的直播频道</EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }
  return <LiveTVViewer channels={data.channels} />
}
