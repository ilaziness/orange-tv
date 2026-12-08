'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import type { ClientLiveRoomDetail } from '@orange-tv/shared'
import { formatLiveCategoryName, LiveRoomStatusLiving } from '@orange-tv/shared'
import { AlertCircleIcon, ArrowLeftIcon } from 'lucide-react'
import { Player } from '@/components/Player'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { clientApi, errorMessage } from '@/lib/api'
import { ensureClientApiOrigin } from '@/lib/api-origin'
import { parseRouteId } from '@/lib/search-params'
import { useSettingsStore } from '@/store/settings'

const PLAY_URL_REFRESH_BUFFER_MS = 60_000
const PLAY_URL_REFRESH_RETRY_MS = 15_000

function playUrlRefreshDelay(expiresAt: number): number {
  const delay = expiresAt * 1000 - Date.now() - PLAY_URL_REFRESH_BUFFER_MS
  return delay > 0 ? delay : 0
}

export default function LiveWatchView({ id }: { id: string }) {
  const roomId = parseRouteId(id)
  const siteName = useSettingsStore((s) => s.name)
  const [room, setRoom] = useState<ClientLiveRoomDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!roomId) {
      setLoading(false)
      setRoom(null)
      setError('无效的直播间')
      return
    }
    let cancelled = false
    setLoading(true)
    setRoom(null)
    setError('')
    ensureClientApiOrigin()
    void clientApi
      .liveRoom(roomId)
      .then((res) => {
        if (cancelled) return
        setRoom(res.data || null)
        setError('')
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setRoom(null)
        setError(errorMessage(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [roomId])

  useEffect(() => {
    const expiresAt = room?.play_url_expires_at
    if (!roomId || !expiresAt || !Number.isFinite(expiresAt) || expiresAt <= 0) return
    let cancelled = false
    let timer = 0
    const schedule = (delayMs: number) => {
      timer = window.setTimeout(() => {
        void (async () => {
          try {
            const res = await clientApi.liveRoom(roomId)
            if (cancelled) return
            const next = res.data
            if (!next) {
              schedule(PLAY_URL_REFRESH_RETRY_MS)
              return
            }
            setRoom(next)
            setError('')
            const nextExpiresAt = next.play_url_expires_at
            if (!nextExpiresAt || nextExpiresAt === expiresAt) schedule(PLAY_URL_REFRESH_RETRY_MS)
          } catch {
            if (!cancelled) schedule(PLAY_URL_REFRESH_RETRY_MS)
          }
        })()
      }, delayMs)
    }
    schedule(playUrlRefreshDelay(expiresAt))
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [roomId, room?.play_url_expires_at])

  useEffect(() => {
    if (!room?.title) return
    document.title = `${room.title} | ${siteName}`
  }, [room?.title, siteName])

  if (loading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="aspect-video w-full rounded-xl" />
        <Skeleton className="h-8 w-1/2" />
      </div>
    )
  }
  if (error) {
    return (
      <div className="flex flex-col gap-4">
        <Button variant="ghost" size="sm" className="w-fit" nativeButton={false} render={<Link href="/live" />}>
          <ArrowLeftIcon data-icon="inline-start" />
          返回直播列表
        </Button>
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>加载失败</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      </div>
    )
  }
  if (!room) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>直播间不存在</EmptyTitle>
          <EmptyDescription>
            <Link href="/live" className="text-primary underline-offset-4 hover:underline">
              返回直播列表
            </Link>
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }

  const nickname = room.streamer_nickname || room.streamer_str_id || '主播'
  const living = room.status === LiveRoomStatusLiving
  const playSrc = room.play_hls_url || room.play_flv_url || ''
  const playType = room.play_hls_url ? 'hls' : room.play_flv_url ? 'flv' : undefined
  const category = formatLiveCategoryName(room.category_name, room.sub_category_name)

  return (
    <div className="flex flex-col gap-6">
      <Button variant="ghost" size="sm" className="w-fit" nativeButton={false} render={<Link href="/live" />}>
        <ArrowLeftIcon data-icon="inline-start" />
        返回直播列表
      </Button>
      <div className="overflow-hidden rounded-xl border border-border">
        {playSrc && living ? (
          <Player url={playSrc} type={playType} poster={room.cover || undefined} isLive autoplay />
        ) : (
          <div className="flex aspect-video items-center justify-center bg-muted text-sm text-muted-foreground">
            {living ? '暂无可用播放地址' : '主播暂时不在直播'}
          </div>
        )}
      </div>
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold">{room.title || '未命名直播间'}</h1>
          <Badge variant={living ? 'destructive' : 'secondary'}>{living ? '直播中' : '未开播'}</Badge>
          {category ? <Badge variant="outline">{category}</Badge> : null}
        </div>
        <div className="flex items-center gap-3">
          <Avatar>
            {room.streamer_avatar ? <AvatarImage src={room.streamer_avatar} alt="" /> : null}
            <AvatarFallback>{(nickname[0] || 'L').toUpperCase()}</AvatarFallback>
          </Avatar>
          <span className="text-sm">{nickname}</span>
        </div>
        {room.notice ? <p className="text-sm whitespace-pre-wrap text-muted-foreground">{room.notice}</p> : null}
      </div>
    </div>
  )
}
