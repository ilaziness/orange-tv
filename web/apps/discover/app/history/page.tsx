'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import type { HistoryItem } from '@orange-tv/shared'
import { AlertCircleIcon, FilmIcon } from 'lucide-react'
import { toast } from 'sonner'
import { RequireAuth } from '@/components/auth/RequireAuth'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Spinner } from '@/components/ui/spinner'
import { clientApi, errorMessage } from '@/lib/api'
import { ensureClientApiOrigin } from '@/lib/api-origin'
import { formatTime } from '@/lib/playbackHistory'

function dayKey(iso: string): string {
  const date = new Date(iso.replace(' ', 'T'))
  if (Number.isNaN(date.getTime())) return '未知日期'
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function dayLabel(key: string): string {
  if (key === '未知日期') return key
  const today = new Date()
  const todayKey = dayKey(today.toISOString())
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  if (key === todayKey) return '今天'
  if (key === dayKey(yesterday.toISOString())) return '昨天'
  return key
}

function HistoryCard({ item }: { item: HistoryItem }) {
  const [broken, setBroken] = useState(false)
  const meta = [item.category_name, item.year].filter(Boolean)
  return (
    <Link href={`/play/${item.video_id}/${item.play_source_id}/${item.episode_id}`} className="block w-28 shrink-0">
      <Card className="gap-0 overflow-hidden pt-0 pb-1.5">
        <div className="relative flex aspect-[2/3] items-center justify-center bg-muted">
          {item.cover && !broken ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.cover}
              alt={item.title}
              className="absolute inset-0 size-full object-cover"
              onError={() => setBroken(true)}
            />
          ) : (
            <FilmIcon className="size-8 text-muted-foreground/40" />
          )}
          {item.progress > 0 ? (
            <div className="absolute right-0 bottom-0 left-0 bg-foreground/70 px-2 py-1 text-xs text-background">
              {formatTime(item.progress)}
            </div>
          ) : null}
        </div>
        <div className="flex flex-col gap-0.5 p-1.5">
          <h3 className="truncate text-xs font-medium">{item.title}</h3>
          {meta.length ? <p className="truncate text-xs text-muted-foreground">{meta.join(' · ')}</p> : null}
        </div>
      </Card>
    </Link>
  )
}

function HistoryBody() {
  const [items, setItems] = useState<HistoryItem[]>([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    ensureClientApiOrigin()
    void clientApi
      .listHistory(1)
      .then((res) => {
        if (cancelled) return
        setItems(res.data?.list || [])
        setTotal(res.data?.total || 0)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorMessage(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const groups = useMemo(() => {
    const map = new Map<string, HistoryItem[]>()
    for (const item of items) {
      const key = dayKey(item.last_played_at)
      const list = map.get(key) || []
      list.push(item)
      map.set(key, list)
    }
    return Array.from(map.entries()).sort((a, b) => (a[0] < b[0] ? 1 : -1))
  }, [items])

  const loadMore = async () => {
    const next = page + 1
    setLoadingMore(true)
    try {
      const res = await clientApi.listHistory(next)
      setItems((prev) => [...prev, ...(res.data?.list || [])])
      setTotal(res.data?.total || total)
      setPage(next)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setLoadingMore(false)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner className="size-6" />
      </div>
    )
  }
  if (error && items.length === 0) {
    return (
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertTitle>加载失败</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    )
  }
  if (!items.length) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>暂无观看历史</EmptyTitle>
          <EmptyDescription>观看记录将显示在这里</EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-lg font-semibold">观看历史</h1>
      {groups.map(([key, group]) => (
        <div key={key} className="flex gap-4">
          <div className="flex w-20 shrink-0 flex-col items-end">
            <span className="text-sm font-medium">{dayLabel(key)}</span>
            <div className="mt-2 w-px flex-1 bg-border" />
          </div>
          <div className="flex flex-1 flex-wrap gap-3 pb-2">
            {group.map((item) => (
              <HistoryCard key={`${item.video_id}_${item.episode_id}`} item={item} />
            ))}
          </div>
        </div>
      ))}
      {items.length < total ? (
        <Button variant="outline" className="self-center" disabled={loadingMore} onClick={() => void loadMore()}>
          {loadingMore ? <Spinner data-icon="inline-start" /> : null}
          加载更多
        </Button>
      ) : null}
    </div>
  )
}

export default function HistoryPage() {
  return (
    <RequireAuth>
      <HistoryBody />
    </RequireAuth>
  )
}
