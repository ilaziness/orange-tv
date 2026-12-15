import { useCallback, useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router'
import { isValidEmail, sanitizeEmailInput } from '@orange-tv/shared'
import { clientApi, errorMessage } from '@/lib/api'
import { useAuthStore } from '@/store/auth'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'
import { AlertCircleIcon } from 'lucide-react'
import { usePageTitle } from '@/hooks/usePageTitle'
import { usePageSeo } from '@/hooks/usePageSeo'
import { CaptchaChallengeDialog } from '@/components/auth/CaptchaChallengeDialog'
import { PasswordInput } from '@/components/shared'

export function Component() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [captchaOpen, setCaptchaOpen] = useState(false)
  const navigate = useNavigate()
  const completeLogin = useAuthStore((s) => s.completeLogin)
  const token = useAuthStore((s) => s.token)
  const profile = useAuthStore((s) => s.profile)

  usePageTitle('登录')
  usePageSeo({ title: '登录', path: '/login', noindex: true })

  useEffect(() => {
    if (token && profile) {
      navigate('/', { replace: true })
    }
  }, [token, profile, navigate])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    const em = email.trim()
    const p = password.trim()
    if (!isValidEmail(em) || p.length < 5 || p.length > 30) {
      setError('邮箱或密码格式不正确')
      return
    }
    setCaptchaOpen(true)
  }

  const loadChallenge = useCallback(async () => {
    const res = await clientApi.captcha('login')
    if (!res.data?.id) throw new Error('验证码加载失败')
    return res.data
  }, [])

  const onCaptchaCompleted = useCallback(
    async (captchaId: string, captcha: string) => {
      setSubmitting(true)
      setError('')
      try {
        const res = await clientApi.login(email.trim(), password.trim(), captchaId, captcha)
        if (!res.data?.access_token || !res.data?.refresh_token || !res.data?.user) {
          throw new Error('登录响应异常，请重试')
        }
        completeLogin(res.data.access_token, res.data.refresh_token, res.data.user)
        navigate('/', { replace: true })
      } catch (err) {
        setError(errorMessage(err))
      } finally {
        setSubmitting(false)
      }
    },
    [completeLogin, email, navigate, password],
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
            <Link to="/register" className="text-primary underline-offset-4 hover:underline">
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
