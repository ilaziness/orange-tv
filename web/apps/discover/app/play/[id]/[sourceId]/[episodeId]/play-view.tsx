'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import type { ClientVideoDetail, PlayEpisodeResponse } from '@orange-tv/shared'
import { AlertCircleIcon } from 'lucide-react'
import { Player } from '@/components/Player'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { clientApi, errorMessage } from '@/lib/api'
import { ensureClientApiOrigin } from '@/lib/api-origin'
import { parseRouteId } from '@/lib/search-params'
import { saveHistory } from '@/lib/playbackHistory'
import { useAuthStore } from '@/store/auth'
import { useSettingsStore } from '@/store/settings'

export default function PlayView({
  id,
  sourceId: sourceIdParam,
  episodeId: episodeIdParam,
}: {
  id: string
  sourceId: string
  episodeId: string
}) {
  const videoId = parseRouteId(id)
  const sourceId = parseRouteId(sourceIdParam)
  const episodeId = parseRouteId(episodeIdParam)
  const profile = useAuthStore((s) => s.profile)
  const siteName = useSettingsStore((s) => s.name)
  const userId = profile?.id ?? 0
  const [detail, setDetail] = useState<ClientVideoDetail | null>(null)
  const [episode, setEpisode] = useState<PlayEpisodeResponse | null>(null)
  const [resumeAt, setResumeAt] = useState<number | undefined>(undefined)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const syncing = useRef(false)
  const lastSaved = useRef(0)

  useEffect(() => {
    if (!videoId || !sourceId || !episodeId) {
      setLoading(false)
      setError('无效的播放地址')
      return
    }
    let cancelled = false
    setLoading(true)
    setError('')
    setResumeAt(undefined)
    ensureClientApiOrigin()
    void (async () => {
      try {
        const [detailRes, episodeRes] = await Promise.all([
          clientApi.video(videoId),
          clientApi.playEpisode(videoId, sourceId, episodeId),
        ])
        if (cancelled) return
        setDetail(detailRes.data || null)
        setEpisode(episodeRes.data || null)
      } catch (err) {
        if (!cancelled) {
          setDetail(null)
          setEpisode(null)
          setError(errorMessage(err))
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [episodeId, sourceId, videoId])

  useEffect(() => {
    if (!videoId || !sourceId || !episodeId || !userId) return
    let cancelled = false
    ensureClientApiOrigin()
    void clientApi
      .getHistory(videoId)
      .then((history) => {
        if (cancelled) return
        const item = history.data
        const progress = item?.progress
        if (
          item &&
          item.episode_id === episodeId &&
          item.play_source_id === sourceId &&
          typeof progress === 'number' &&
          Number.isFinite(progress) &&
          progress > 1
        ) {
          setResumeAt(progress)
        }
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [episodeId, sourceId, userId, videoId])

  const onProgress = useCallback(
    (currentTime: number, duration: number) => {
      if (!detail?.title || currentTime < 1) return
      const now = Date.now()
      if (now - lastSaved.current < 5000) return
      lastSaved.current = now
      saveHistory({
        videoId,
        sourceId,
        episodeId,
        progress: currentTime,
        title: detail.title,
        updatedAt: now,
      })
      if (!profile || syncing.current) return
      syncing.current = true
      void clientApi
        .upsertHistory({
          video_id: videoId,
          play_source_id: sourceId,
          episode_id: episodeId,
          progress: Math.floor(currentTime),
          duration: Math.floor(duration || 0),
          last_played_at: new Date().toISOString(),
        })
        .catch(() => undefined)
        .finally(() => {
          syncing.current = false
        })
    },
    [detail?.title, episodeId, profile, sourceId, videoId],
  )

  useEffect(() => {
    if (!detail?.title) return
    const currentEpisode = detail.sources
      .flatMap((source) => source.episodes)
      .find((ep) => ep.id === episodeId)
    const episodeLabel = currentEpisode ? currentEpisode.title || `第${currentEpisode.episode}集` : ''
    document.title = episodeLabel
      ? `${detail.title} · ${episodeLabel} | ${siteName}`
      : `${detail.title} | ${siteName}`
  }, [detail, episodeId, siteName])

  const fallback = videoId ? `/video/${videoId}` : '/'

  if (loading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="aspect-video w-full rounded-xl" />
        <Skeleton className="h-8 w-1/3" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-col gap-4">
        <Button variant="ghost" size="sm" className="w-fit" nativeButton={false} render={<Link href={fallback} />}>
          返回详情
        </Button>
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>加载失败</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      </div>
    )
  }

  if (!detail || !episode?.url) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>无法播放</EmptyTitle>
          <EmptyDescription>
            <Link href={fallback} className="text-primary underline-offset-4 hover:underline">
              返回详情
            </Link>
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }

  const current = detail.sources.flatMap((source) => source.episodes).find((ep) => ep.id === episodeId)

  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-hidden rounded-xl border border-border">
        <Player
          url={episode.url}
          type={episode.format}
          poster={detail.cover || undefined}
          startTime={resumeAt}
          onProgress={onProgress}
        />
      </div>
      <div className="flex flex-col gap-2">
        <h1 className="text-xl font-bold">
          {detail.title}
          {current ? ` · ${current.title || `第${current.episode}集`}` : ''}
        </h1>
        <Button variant="ghost" size="sm" className="w-fit" nativeButton={false} render={<Link href={fallback} />}>
          查看详情
        </Button>
      </div>
      <div className="flex flex-col gap-3">
        {detail.sources.map((source) => (
          <div key={source.id} className="flex flex-col gap-2">
            <p className="text-sm font-medium">{source.name}</p>
            <div className="flex flex-wrap gap-2">
              {source.episodes.map((ep) => (
                <Button
                  key={ep.id}
                  size="sm"
                  variant={ep.id === episodeId && source.id === sourceId ? 'default' : 'outline'}
                  nativeButton={false}
                  render={<Link href={`/play/${videoId}/${source.id}/${ep.id}`} />}
                >
                  {ep.title || `第${ep.episode}集`}
                </Button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
