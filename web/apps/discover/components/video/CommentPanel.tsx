'use client'

import { useState } from 'react'
import Link from 'next/link'
import type { CommentItem } from '@orange-tv/shared'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Empty, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { clientApi, errorMessage } from '@/lib/api'
import { useAuthStore } from '@/store/auth'
import { useSettingsStore } from '@/store/settings'

const COMMENT_MAX_LENGTH = 200

export function CommentPanel({
  videoId,
  initialComments,
  initialTotal,
  commentReview,
}: {
  videoId: number
  initialComments: CommentItem[]
  initialTotal: number
  commentReview?: boolean
}) {
  const profile = useAuthStore((s) => s.profile)
  const settingsReview = useSettingsStore((s) => s.feature.comment_review)
  const reviewRequired = commentReview ?? settingsReview
  const [boundVideoId, setBoundVideoId] = useState(videoId)
  const [comments, setComments] = useState(initialComments)
  const [total, setTotal] = useState(initialTotal)
  const [page, setPage] = useState(1)
  const [content, setContent] = useState('')
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  if (boundVideoId !== videoId) {
    setBoundVideoId(videoId)
    setComments(initialComments)
    setTotal(initialTotal)
    setPage(1)
    setContent('')
    setLoading(false)
    setSubmitting(false)
  }

  const load = async (nextPage: number) => {
    setLoading(true)
    try {
      const res = await clientApi.listComments(videoId, nextPage)
      setComments(res.data?.list || [])
      setTotal(res.data?.total || 0)
      setPage(res.data?.page || nextPage)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const text = content.trim()
    if (!text || text.length > COMMENT_MAX_LENGTH) {
      toast.error(`评论长度应为 1-${COMMENT_MAX_LENGTH} 字`)
      return
    }
    setSubmitting(true)
    try {
      await clientApi.createComment(videoId, text, 0)
      setContent('')
      toast.success(reviewRequired ? '评论已提交，审核通过后展示' : '评论已提交')
      await load(1)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const hasMore = page * 20 < total

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">评论 {total > 0 ? `(${total})` : ''}</h2>
      {profile ? (
        <form onSubmit={(e) => void submit(e)}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor={`comment-${videoId}`} className="sr-only">
                评论内容
              </FieldLabel>
              <Textarea
                id={`comment-${videoId}`}
                value={content}
                maxLength={COMMENT_MAX_LENGTH}
                placeholder={`写下你的看法（最多 ${COMMENT_MAX_LENGTH} 字）`}
                onChange={(e) => setContent(e.target.value)}
              />
            </Field>
            <Button type="submit" className="w-fit" disabled={submitting || !content.trim()}>
              发表评论
            </Button>
          </FieldGroup>
        </form>
      ) : (
        <p className="text-sm text-muted-foreground">
          <Link href="/login" className="text-primary underline-offset-4 hover:underline">
            登录
          </Link>
          后即可发表评论
        </p>
      )}
      {loading && comments.length === 0 ? <Skeleton className="h-16 w-full" /> : null}
      {!loading && comments.length === 0 ? (
        <Empty className="min-h-0 flex-none border-0 p-4">
          <EmptyHeader>
            <EmptyTitle>暂无评论</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : null}
      <ul className="flex flex-col gap-3">
        {comments.map((item) => (
          <li key={item.id} className="rounded-lg border border-border p-3">
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="font-medium">{item.nickname || '用户'}</span>
              <span className="text-xs text-muted-foreground">{item.created_at}</span>
            </div>
            <p className="mt-1 text-sm whitespace-pre-wrap">{item.content}</p>
          </li>
        ))}
      </ul>
      {page > 1 || hasMore ? (
        <div className="flex items-center justify-center gap-3">
          <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => void load(page - 1)}>
            上一页
          </Button>
          <span className="text-sm text-muted-foreground">第 {page} 页</span>
          <Button variant="outline" size="sm" disabled={!hasMore || loading} onClick={() => void load(page + 1)}>
            下一页
          </Button>
        </div>
      ) : null}
    </section>
  )
}
