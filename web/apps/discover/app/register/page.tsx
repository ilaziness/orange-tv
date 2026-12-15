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
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { clientApi, errorMessage } from '@/lib/api'
import { ensureClientApiOrigin } from '@/lib/api-origin'
import { useAuthStore } from '@/store/auth'

export default function RegisterPage() {
  const router = useRouter()
  const token = useAuthStore((s) => s.token)
  const ready = useAuthStore((s) => s.ready)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [nickname, setNickname] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [captchaOpen, setCaptchaOpen] = useState(false)

  useEffect(() => {
    if (ready && token) router.replace('/')
  }, [ready, router, token])

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError('')
    const em = email.trim()
    const pwd = password.trim()
    const confirm = confirmPassword.trim()
    const nick = nickname.trim()
    if (!isValidEmail(em)) {
      setError('邮箱格式不正确')
      return
    }
    if (pwd.length < 5 || pwd.length > 30) {
      setError('密码长度应为5-30位')
      return
    }
    if (pwd !== confirm) {
      setError('两次密码不一致')
      return
    }
    if (nick && (nick.length < 3 || nick.length > 15)) {
      setError('昵称长度应为3-15位')
      return
    }
    setCaptchaOpen(true)
  }

  const loadChallenge = useCallback(async () => {
    ensureClientApiOrigin()
    const res = await clientApi.captcha('register')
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
        const nick = nickname.trim()
        await clientApi.register(em, pwd, captchaId, captcha, nick || undefined)
        router.push('/login')
      } catch (err) {
        setError(errorMessage(err))
      } finally {
        setSubmitting(false)
      }
    },
    [email, nickname, password, router],
  )

  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>注册</CardTitle>
          <CardDescription>使用邮箱注册账号</CardDescription>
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
                  placeholder="5-30 位"
                  minLength={5}
                  maxLength={30}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </Field>
              <Field data-invalid={password !== confirmPassword && confirmPassword ? true : undefined}>
                <FieldLabel htmlFor="confirmPassword">确认密码</FieldLabel>
                <PasswordInput
                  id="confirmPassword"
                  placeholder="请再次输入密码"
                  minLength={5}
                  maxLength={30}
                  value={confirmPassword}
                  aria-invalid={password !== confirmPassword && confirmPassword ? true : undefined}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
                {password !== confirmPassword && confirmPassword ? <FieldError>两次密码不一致</FieldError> : null}
              </Field>
              <Field>
                <FieldLabel htmlFor="nickname">昵称（可选）</FieldLabel>
                <Input
                  id="nickname"
                  placeholder="3-15 位，不填则使用邮箱前缀"
                  minLength={3}
                  maxLength={15}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value.slice(0, 15))}
                />
              </Field>
              <Button type="submit" disabled={submitting || captchaOpen} className="w-full">
                {submitting || captchaOpen ? <Spinner data-icon="inline-start" /> : null}
                注册
              </Button>
            </FieldGroup>
          </form>
          <p className="mt-4 text-center text-sm text-muted-foreground">
            已有账号？{' '}
            <Link href="/login" className="text-primary underline-offset-4 hover:underline">
              登录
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
