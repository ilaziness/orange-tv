import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import PlayView from './play-view'

export const metadata: Metadata = {
  title: '播放',
  robots: { index: false, follow: false },
}

async function PlayContent({
  params,
}: {
  params: Promise<{ id: string; sourceId: string; episodeId: string }>
}) {
  const { id, sourceId, episodeId } = await params
  return <PlayView id={id} sourceId={sourceId} episodeId={episodeId} />
}

export default function PlayPage({
  params,
}: {
  params: Promise<{ id: string; sourceId: string; episodeId: string }>
}) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-4">
          <Skeleton className="aspect-video w-full rounded-xl" />
          <Skeleton className="h-8 w-1/3" />
        </div>
      }
    >
      <PlayContent params={params} />
    </Suspense>
  )
}
