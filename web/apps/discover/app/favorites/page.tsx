'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import type { FavoriteItem } from '@orange-tv/shared'
import { AlertCircleIcon, FilmIcon, HeartIcon } from 'lucide-react'
import { toast } from 'sonner'
import { RequireAuth } from '@/components/auth/RequireAuth'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Spinner } from '@/components/ui/spinner'
import { clientApi, errorMessage } from '@/lib/api'
import { ensureClientApiOrigin } from '@/lib/api-origin'

function FavoriteCard({ item, onRemoved }: { item: FavoriteItem; onRemoved: (id: number) => void }) {
  const [broken, setBroken] = useState(false)
  const [removing, setRemoving] = useState(false)
  const meta = [item.category_name, item.year ? String(item.year) : ''].filter(Boolean)

  const remove = async () => {
    if (removing) return
    setRemoving(true)
    try {
      await clientApi.removeFavorite(item.video_id)
      toast.success('已取消收藏')
      onRemoved(item.video_id)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setRemoving(false)
    }
  }

  return (
    <Card className="relative w-28 shrink-0 gap-0 overflow-hidden pt-0 pb-1.5">
      <Link href={`/video/${item.video_id}`} className="block">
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
          {item.rating ? (
            <Badge className="absolute top-1 left-1 bg-foreground/70 text-background">{item.rating.toFixed(1)}</Badge>
          ) : null}
        </div>
        <div className="flex flex-col gap-0.5 p-1.5">
          <h3 className="truncate text-xs font-medium">{item.title}</h3>
          {meta.length ? <p className="truncate text-xs text-muted-foreground">{meta.join(' · ')}</p> : null}
        </div>
      </Link>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        className="absolute top-1 right-1 bg-background/80"
        aria-label="取消收藏"
        disabled={removing}
        onClick={() => void remove()}
      >
        <HeartIcon className="fill-current" />
      </Button>
    </Card>
  )
}

function FavoritesBody() {
  const [items, setItems] = useState<FavoriteItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    ensureClientApiOrigin()
    void clientApi
      .listFavorites(1)
      .then((res) => {
        if (!cancelled) setItems(res.data?.list || [])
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

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner className="size-6" />
      </div>
    )
  }
  if (error) {
    return (
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertTitle>加载失败</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    )
  }
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-lg font-semibold">我的收藏</h1>
      {!items.length ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>暂无收藏</EmptyTitle>
            <EmptyDescription>去发现更多精彩内容</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-wrap gap-3">
          {items.map((item) => (
            <FavoriteCard
              key={item.video_id}
              item={item}
              onRemoved={(id) => setItems((prev) => prev.filter((row) => row.video_id !== id))}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default function FavoritesPage() {
  return (
    <RequireAuth>
      <FavoritesBody />
    </RequireAuth>
  )
}
