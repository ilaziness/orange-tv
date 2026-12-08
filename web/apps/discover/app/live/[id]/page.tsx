import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import LiveWatchView from './watch-view'

export const metadata: Metadata = {
  title: '直播间',
  robots: { index: false, follow: false },
}

async function LiveWatchContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <LiveWatchView id={id} />
}

export default function LiveWatchPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-4">
          <Skeleton className="aspect-video w-full rounded-xl" />
          <Skeleton className="h-8 w-1/2" />
        </div>
      }
    >
      <LiveWatchContent params={params} />
    </Suspense>
  )
}
