'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { StarIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Spinner } from '@/components/ui/spinner'
import { clientApi, errorMessage } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/store/auth'

const STAR_COUNT = 10
const MIN_SCORE = 0.5
const MAX_SCORE = 10

function clampScore(value: number): number {
  if (value < MIN_SCORE) return MIN_SCORE
  if (value > MAX_SCORE) return MAX_SCORE
  return value
}

function roundToHalf(value: number): number {
  return Math.round(value * 2) / 2
}

export function RatingStars({
  videoId,
  rating,
  ratingCount,
  enabled,
}: {
  videoId: number
  rating: number
  ratingCount?: number
  enabled: boolean
}) {
  const profile = useAuthStore((s) => s.profile)
  const router = useRouter()
  const [hoverScore, setHoverScore] = useState<number | null>(null)
  const [myScore, setMyScore] = useState(0)
  const [currentRating, setCurrentRating] = useState(rating)
  const [currentCount, setCurrentCount] = useState(ratingCount ?? 0)
  const [submitting, setSubmitting] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const baseScore = myScore > 0 ? myScore : currentRating
  const displayScore = hoverScore ?? baseScore

  useEffect(() => {
    setCurrentRating(rating)
    setCurrentCount(ratingCount ?? 0)
  }, [rating, ratingCount])

  useEffect(() => {
    if (!profile || videoId <= 0) {
      setMyScore(0)
      return
    }
    let cancelled = false
    clientApi
      .getRating(videoId)
      .then((res) => {
        if (cancelled || !res.data) return
        setMyScore(res.data.my_score)
        setCurrentRating(res.data.rating)
        setCurrentCount(res.data.rating_count)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [profile, videoId])

  const scoreFromEvent = (clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect || rect.width <= 0) return null
    return clampScore(roundToHalf(((clientX - rect.left) / rect.width) * STAR_COUNT))
  }

  const submit = async (score: number) => {
    if (!enabled || submitting || score < MIN_SCORE) return
    if (!profile) {
      router.push('/login')
      return
    }
    setSubmitting(true)
    try {
      const res = await clientApi.rateVideo(videoId, score)
      if (res.data) {
        setMyScore(res.data.my_score)
        setCurrentRating(res.data.rating)
        setCurrentCount(res.data.rating_count)
      }
      toast.success('评分成功')
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setSubmitting(false)
      setHoverScore(null)
    }
  }

  return (
    <div className="flex items-center gap-2">
      <div
        ref={containerRef}
        className={cn('relative flex items-center', enabled && !submitting ? 'cursor-pointer' : 'cursor-default')}
        onMouseMove={(e) => {
          if (!enabled || submitting) return
          setHoverScore(scoreFromEvent(e.clientX))
        }}
        onMouseLeave={() => setHoverScore(null)}
        onClick={(e) => {
          const score = hoverScore ?? scoreFromEvent(e.clientX)
          if (score != null) void submit(score)
        }}
        role={enabled ? 'slider' : undefined}
        tabIndex={enabled ? 0 : undefined}
        aria-label="评分"
        aria-valuemin={MIN_SCORE}
        aria-valuemax={MAX_SCORE}
        aria-valuenow={displayScore}
      >
        <div className="flex">
          {Array.from({ length: STAR_COUNT }).map((_, i) => (
            <StarIcon key={i} className="size-4 text-muted-foreground" strokeWidth={1.5} />
          ))}
        </div>
        <div
          className="absolute inset-0 flex overflow-hidden"
          style={{ width: `${(displayScore / STAR_COUNT) * 100}%` }}
        >
          {Array.from({ length: STAR_COUNT }).map((_, i) => (
            <StarIcon key={i} className="size-4 shrink-0 fill-primary text-primary" strokeWidth={1.5} />
          ))}
        </div>
      </div>
      {submitting ? (
        <Spinner className="size-3.5 text-muted-foreground" />
      ) : (
        <span className="text-sm font-medium tabular-nums">
          {(hoverScore ?? currentRating).toFixed(1)}
        </span>
      )}
      {currentCount > 0 ? <span className="text-xs text-muted-foreground">{currentCount} 人评分</span> : null}
    </div>
  )
}
