'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { HeartIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { clientApi, errorMessage } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/store/auth'

export function FavoriteButton({ videoId }: { videoId: number }) {
  const profile = useAuthStore((s) => s.profile)
  const router = useRouter()
  const [favorited, setFavorited] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!profile || videoId <= 0) return
    let cancelled = false
    clientApi
      .checkFavorite(videoId)
      .then((res) => {
        if (!cancelled) setFavorited(Boolean(res.data?.favorited))
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [profile, videoId])

  const handleClick = async () => {
    if (!profile) {
      router.push(`/login`)
      return
    }
    if (videoId <= 0 || loading) return
    setLoading(true)
    try {
      if (favorited) {
        await clientApi.removeFavorite(videoId)
        setFavorited(false)
        toast.success('已取消收藏')
      } else {
        await clientApi.addFavorite(videoId)
        setFavorited(true)
        toast.success('收藏成功')
      }
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Button variant={favorited ? 'default' : 'outline'} size="sm" disabled={loading} onClick={() => void handleClick()}>
      <HeartIcon data-icon="inline-start" className={cn(favorited && 'fill-current')} />
      {favorited ? '已收藏' : '收藏'}
    </Button>
  )
}
