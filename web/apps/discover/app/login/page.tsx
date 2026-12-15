'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { isValidEmail, sanitizeEmailInput } from '@orange-tv/shared'
import { AlertCircleIcon } from 'lucide-react'
import { CaptchaChallengeDialog } from '@/components/auth/CaptchaChallengeDialog'
import { PasswordInput } from '@/components/auth/PasswordInput'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { clientApi, errorMessage } from '@/lib/api'
import { ensureClientApiOrigin } from '@/lib/api-origin'
import { useAuthStore } from '@/store/auth'

export default function LoginPage() {
  const router = useRouter()
  const completeLogin = useAuthStore((s) => s.completeLogin)
  const token = useAuthStore((s) => s.token)
  const profile = useAuthStore((s) => s.profile)
  const ready = useAuthStore((s) => s.ready)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [captchaOpen, setCaptchaOpen] = useState(false)

  useEffect(() => {
    if (ready && token && profile) router.replace('/')
  }, [profile, ready, router, token])

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError('')
    const em = email.trim()
    const pwd = password.trim()
    if (!isValidEmail(em) || pwd.length < 5 || pwd.length > 30) {
      setError('邮箱或密码格式不正确')
      return
    }
    setCaptchaOpen(true)
  }

  const loadChallenge = useCallback(async () => {
    ensureClientApiOrigin()
    const res = await clientApi.captcha('login')
    if (!res.data?.id) throw new Error('验证码加载失败')
    return res.data
  }, [])

  const onCaptchaCompleted = useCallback(
    async (captchaId: string, captcha: string) => {
      setSubmitting(true)
      setError('')
      ensureClientApiOrigin()
      try {
        const em = email.trim()
        const pwd = password.trim()
        const res = await clientApi.login(em, pwd, captchaId, captcha)
        if (!res.data?.access_token || !res.data.refresh_token || !res.data.user) {
          throw new Error('登录响应异常，请重试')
        }
        completeLogin(res.data.access_token, res.data.refresh_token, res.data.user)
        router.replace('/')
      } catch (err) {
        setError(errorMessage(err))
      } finally {
        setSubmitting(false)
      }
    },
    [completeLogin, email, password, router],
  )

  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>登录</CardTitle>
          <CardDescription>登录后享受更多功能</CardDescription>
        </CardHeader>
        <CardContent>
          {error ? (
            <Alert variant="destructive" className="mb-4">
              <AlertCircleIcon />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
          <form onSubmit={handleSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="email">邮箱</FieldLabel>
                <Input
                  id="email"
                  type="email"
                  placeholder="请输入邮箱"
                  maxLength={128}
                  value={email}
                  onChange={(e) => setEmail(sanitizeEmailInput(e.target.value))}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="password">密码</FieldLabel>
                <PasswordInput
                  id="password"
                  placeholder="请输入密码"
                  minLength={5}
                  maxLength={30}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </Field>
              <Button type="submit" disabled={submitting || captchaOpen} className="w-full">
                {submitting || captchaOpen ? <Spinner data-icon="inline-start" /> : null}
                登录
              </Button>
            </FieldGroup>
          </form>
          <p className="mt-4 text-center text-sm text-muted-foreground">
            还没有账号？{' '}
            <Link href="/register" className="text-primary underline-offset-4 hover:underline">
              注册
            </Link>
          </p>
        </CardContent>
      </Card>
      <CaptchaChallengeDialog
        open={captchaOpen}
        onOpenChange={setCaptchaOpen}
        loadChallenge={loadChallenge}
        onCompleted={onCaptchaCompleted}
      />
    </div>
  )
}
