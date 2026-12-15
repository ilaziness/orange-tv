import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { isValidEmail, sanitizeEmailInput } from '@orange-tv/shared'
import { clientApi, errorMessage } from '@/lib/api'
import { useAuthStore } from '@/store/auth'
import { useLoginDialogStore } from '@/store/loginDialog'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'
import { AlertCircleIcon } from 'lucide-react'
import { CaptchaChallengeDialog } from '@/components/auth/CaptchaChallengeDialog'
import { PasswordInput } from '@/components/shared'

export function LoginDialog() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [captchaOpen, setCaptchaOpen] = useState(false)
  const isOpen = useLoginDialogStore((s) => s.isOpen)
  const close = useLoginDialogStore((s) => s.close)
  const completeLogin = useAuthStore((s) => s.completeLogin)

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
        close()
      } catch (err) {
        setError(errorMessage(err))
      } finally {
        setSubmitting(false)
      }
    },
    [close, completeLogin, email, password],
  )

  return (
    <>
      <Dialog
        open={isOpen}
        onOpenChange={(open) => {
          if (!open) {
            setCaptchaOpen(false)
            close()
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>登录</DialogTitle>
            <DialogDescription>登录后享受更多功能</DialogDescription>
          </DialogHeader>
          {error ? (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
          <form onSubmit={handleSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="login-dialog-email">邮箱</FieldLabel>
                <Input
                  id="login-dialog-email"
                  type="email"
                  placeholder="请输入邮箱"
                  maxLength={128}
                  value={email}
                  onChange={(e) => setEmail(sanitizeEmailInput(e.target.value))}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="login-dialog-password">密码</FieldLabel>
                <PasswordInput
                  id="login-dialog-password"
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
          <p className="text-center text-sm text-muted-foreground">
            还没有账号？{' '}
            <Link
              to="/register"
              className="text-primary underline-offset-4 hover:underline"
              onClick={() => close()}
            >
              注册
            </Link>
          </p>
        </DialogContent>
      </Dialog>
      <CaptchaChallengeDialog
        open={captchaOpen}
        onOpenChange={setCaptchaOpen}
        loadChallenge={loadChallenge}
        onCompleted={onCaptchaCompleted}
      />
    </>
  )
}
