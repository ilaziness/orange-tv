import { useNavigate } from 'react-router'
import { useAuthStore } from '@/store/auth'
import { useCallback, useEffect, useState } from 'react'
import type * as React from 'react'
import { z } from 'zod'
import { adminApi, errorMessage } from '@/lib/api'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Button } from '@/components/ui/button'
import { PasswordInput } from '@/components/shared'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'
import { CaptchaChallengeDialog } from '@/components/auth/CaptchaChallengeDialog'

const loginSchema = z.object({
  username: z.string().min(3, '用户名至少 3 位'),
  password: z.string().min(6, '密码至少 6 位'),
})

export default function LoginPage() {
  const navigate = useNavigate()
  const login = useAuthStore((s) => s.login)
  const token = useAuthStore((s) => s.token)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [captchaOpen, setCaptchaOpen] = useState(false)

  useEffect(() => {
    if (token) navigate('/', { replace: true })
  }, [token, navigate])

  function onSubmit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    const result = loginSchema.safeParse({ username, password })
    if (!result.success) {
      setError(result.error.issues[0]?.message || '请输入有效的用户名和密码')
      return
    }
    setCaptchaOpen(true)
  }

  const loadChallenge = useCallback(async () => {
    const res = await adminApi.captcha('login')
    if (!res.data?.id) throw new Error('验证码加载失败')
    return res.data
  }, [])

  const onCaptchaCompleted = useCallback(
    async (captchaId: string, captcha: string) => {
      setLoading(true)
      setError('')
      try {
        await login(username.trim(), password, captchaId, captcha)
        navigate('/', { replace: true })
      } catch (err) {
        setError(errorMessage(err))
      } finally {
        setLoading(false)
      }
    },
    [login, navigate, password, username],
  )

  return (
    <div className="flex min-h-svh items-center justify-center bg-muted p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="justify-items-center text-center">
          <img src="/logo.svg" alt="小橘TV" className="size-12" />
          <CardTitle>小橘TV 管理后台</CardTitle>
          <CardDescription>使用管理员账号登录</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="username">用户名</FieldLabel>
                <Input
                  id="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  minLength={3}
                  placeholder="请输入用户名"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="password">密码</FieldLabel>
                <PasswordInput
                  id="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  placeholder="请输入密码"
                />
              </Field>
              {error ? (
                <Alert variant="destructive">
                  <AlertTitle>登录失败</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              ) : null}
              <Button type="submit" disabled={loading || captchaOpen} className="w-full">
                {loading || captchaOpen ? <Spinner data-icon="inline-start" /> : null}
                登录
              </Button>
            </FieldGroup>
          </form>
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
