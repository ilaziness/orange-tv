'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { clientApi } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

type CaptchaScene = 'login' | 'register'

const CAPTCHA_WIDTH = 120
const CAPTCHA_HEIGHT = 32

interface CaptchaInputProps {
  scene: CaptchaScene
  onCaptchaChange: (id: string, answer: string) => void
  refreshRef?: React.RefObject<(() => void) | null>
  idPrefix?: string
  disabled?: boolean
}

export function CaptchaInput({
  scene,
  onCaptchaChange,
  refreshRef,
  idPrefix = 'captcha',
  disabled,
}: CaptchaInputProps) {
  const [image, setImage] = useState('')
  const [captchaId, setCaptchaId] = useState('')
  const [answer, setAnswer] = useState('')
  const [loading, setLoading] = useState(false)
  const mountedRef = useRef(true)
  const onChangeRef = useRef(onCaptchaChange)

  useEffect(() => {
    onChangeRef.current = onCaptchaChange
  })

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const res = await clientApi.captcha(scene)
      if (!mountedRef.current) return
      setImage(res.data.image || '')
      setCaptchaId(res.data.id || '')
      setAnswer('')
      onChangeRef.current(res.data.id || '', '')
    } catch {
      if (!mountedRef.current) return
      setImage('')
      setCaptchaId('')
      setAnswer('')
      onChangeRef.current('', '')
    } finally {
      if (mountedRef.current) setLoading(false)
    }
  }, [scene])

  useEffect(() => {
    mountedRef.current = true
    void refresh()
    return () => {
      mountedRef.current = false
    }
  }, [refresh])

  useEffect(() => {
    if (!refreshRef) return
    refreshRef.current = () => {
      void refresh()
    }
  }, [refresh, refreshRef])

  return (
    <Field>
      <FieldLabel htmlFor={`${idPrefix}-input`}>验证码</FieldLabel>
      <div className="flex items-center gap-2">
        <Input
          id={`${idPrefix}-input`}
          type="text"
          placeholder="请输入验证码"
          minLength={4}
          maxLength={6}
          autoComplete="off"
          required
          disabled={disabled || loading}
          value={answer}
          onChange={(e) => {
            const next = e.target.value.slice(0, 6)
            setAnswer(next)
            onChangeRef.current(captchaId, next)
          }}
        />
        <Button
          type="button"
          variant="outline"
          className="h-auto w-auto shrink-0 overflow-hidden bg-background p-0"
          title="点击刷新验证码"
          aria-label="刷新验证码"
          disabled={disabled || loading}
          onClick={() => void refresh()}
        >
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={image}
              alt="验证码"
              width={CAPTCHA_WIDTH}
              height={CAPTCHA_HEIGHT}
              className="block h-8 w-30 max-w-none"
            />
          ) : (
            <span className="inline-flex h-8 w-30 items-center justify-center text-xs text-muted-foreground">
              {loading ? '加载中' : '点击获取'}
            </span>
          )}
        </Button>
      </div>
    </Field>
  )
}
