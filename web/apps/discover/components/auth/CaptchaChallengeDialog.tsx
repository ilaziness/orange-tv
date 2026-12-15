'use client'

import { useCallback, useEffect, useState } from 'react'
import GoCaptcha from 'go-captcha-react'
import {
  formatCaptchaAnswer,
  type CaptchaRawAnswer,
  type CaptchaResult,
} from '@orange-tv/shared'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export type CaptchaChallengeDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  loadChallenge: () => Promise<CaptchaResult>
  /** 业务提交（登录/注册）；失败时由调用方展示错误，弹层关闭 */
  onCompleted: (captchaId: string, captcha: string) => Promise<void>
}

export function CaptchaChallengeDialog({
  open,
  onOpenChange,
  loadChallenge,
  onCompleted,
}: CaptchaChallengeDialogProps) {
  const [challenge, setChallenge] = useState<CaptchaResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    setChallenge(null)
    try {
      setChallenge(await loadChallenge())
    } catch (err) {
      setError(err instanceof Error ? err.message : '验证码加载失败')
    } finally {
      setLoading(false)
    }
  }, [loadChallenge])

  useEffect(() => {
    if (!open) {
      setChallenge(null)
      setError('')
      setSubmitting(false)
      return
    }
    void refresh()
  }, [open, refresh, reloadKey])

  const finish = async (raw: CaptchaRawAnswer) => {
    if (!challenge || submitting) return
    setSubmitting(true)
    setError('')
    try {
      // 业务错误由页面提示；无论成败都关弹层，勿自动刷新逼用户重做验证码
      await onCompleted(challenge.id, formatCaptchaAnswer(raw))
    } finally {
      setSubmitting(false)
      onOpenChange(false)
    }
  }

  const master = challenge?.master_image || challenge?.image || ''
  const thumb = challenge?.thumb_image || ''
  const type = challenge?.type
  const events = {
    refresh: () => setReloadKey((k) => k + 1),
    close: () => onOpenChange(false),
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[360px]" showCloseButton={!submitting}>
        <DialogHeader>
          <DialogTitle>安全验证</DialogTitle>
          <DialogDescription className="sr-only">完成验证码后将自动提交</DialogDescription>
        </DialogHeader>
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        {loading || (!challenge && !error) ? (
          <div className="flex h-48 items-center justify-center">
            <Spinner />
          </div>
        ) : !challenge ? null : type === 'click_text' || type === 'click_shape' ? (
          <GoCaptcha.Click
            data={{ image: master, thumb }}
            config={{ title: '请依次点击' }}
            events={{
              ...events,
              confirm: (dots) => {
                void finish({
                  kind: 'click',
                  dots: dots.map((d) => ({ x: d.x, y: d.y })),
                })
              },
            }}
          />
        ) : type === 'slide' ? (
          <GoCaptcha.Slide
            data={{
              image: master,
              thumb,
              thumbX: challenge.thumb_x || 0,
              thumbY: challenge.thumb_y || 0,
              thumbWidth: challenge.thumb_width || 0,
              thumbHeight: challenge.thumb_height || 0,
            }}
            events={{
              ...events,
              confirm: (point) => {
                void finish({ kind: 'point', x: point.x, y: point.y })
              },
            }}
          />
        ) : type === 'drag' ? (
          <GoCaptcha.SlideRegion
            data={{
              image: master,
              thumb,
              thumbX: challenge.thumb_x || 0,
              thumbY: challenge.thumb_y || 0,
              thumbWidth: challenge.thumb_width || 0,
              thumbHeight: challenge.thumb_height || 0,
            }}
            events={{
              ...events,
              confirm: (point) => {
                void finish({ kind: 'point', x: point.x, y: point.y })
              },
            }}
          />
        ) : type === 'rotate' ? (
          <GoCaptcha.Rotate
            data={{
              image: master,
              thumb,
              thumbSize: challenge.thumb_width || challenge.thumb_height || 0,
            }}
            events={{
              ...events,
              confirm: (angle) => {
                void finish({ kind: 'rotate', angle })
              },
            }}
          />
        ) : (
          <p className="py-8 text-center text-sm text-muted-foreground">暂不支持的验证码类型</p>
        )}
        {submitting ? (
          <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <Spinner />
            提交中…
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
