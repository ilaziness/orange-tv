'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import type { ClientLiveApply, LoginHistoryItem } from '@orange-tv/shared'
import { toast } from 'sonner'
import { RequireAuth } from '@/components/auth/RequireAuth'
import { PasswordInput } from '@/components/auth/PasswordInput'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { clientApi, errorMessage } from '@/lib/api'
import { ensureClientApiOrigin } from '@/lib/api-origin'
import { useAuthStore } from '@/store/auth'
import { useSettingsStore } from '@/store/settings'

type Tab = 'basic' | 'password' | 'history' | 'streamer'

const applyLabel = {
  none: '未申请',
  pending: '审核中',
  approved: '已通过',
  rejected: '已拒绝',
} as const

function ProfileBody() {
  const profile = useAuthStore((s) => s.profile)
  const loadProfile = useAuthStore((s) => s.loadProfile)
  const liveEnabled = useSettingsStore((s) => s.feature.live_enabled)
  const [tab, setTab] = useState<Tab>('basic')
  const [nickname, setNickname] = useState(profile?.nickname || '')
  const [saving, setSaving] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [nextPassword, setNextPassword] = useState('')
  const [history, setHistory] = useState<LoginHistoryItem[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [apply, setApply] = useState<ClientLiveApply | null>(null)
  const [reason, setReason] = useState('')
  const [contact, setContact] = useState('')

  useEffect(() => {
    setNickname(profile?.nickname || '')
  }, [profile?.nickname])

  useEffect(() => {
    if (tab !== 'history') return
    let cancelled = false
    setHistoryLoading(true)
    ensureClientApiOrigin()
    void clientApi
      .loginHistory(1, 10)
      .then((res) => {
        if (!cancelled) setHistory(res.data?.list || [])
      })
      .catch((err: unknown) => toast.error(errorMessage(err)))
      .finally(() => {
        if (!cancelled) setHistoryLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [tab])

  useEffect(() => {
    if (tab !== 'streamer') return
    let cancelled = false
    void clientApi
      .myLiveApply()
      .then((res) => {
        if (!cancelled) setApply(res.data ?? null)
      })
      .catch(() => {
        if (!cancelled) setApply(null)
      })
    return () => {
      cancelled = true
    }
  }, [tab])

  const saveProfile = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const nick = nickname.trim()
    if (nick.length < 3 || nick.length > 15) {
      toast.error('昵称长度应为3-15位')
      return
    }
    setSaving(true)
    try {
      await clientApi.updateProfile({ nickname: nick })
      await loadProfile()
      toast.success('资料已更新')
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const savePassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!currentPassword || nextPassword.length < 5 || nextPassword.length > 30) {
      toast.error('新密码长度应为5-30位')
      return
    }
    setSaving(true)
    try {
      await clientApi.changePassword({ current_password: currentPassword, new_password: nextPassword })
      setCurrentPassword('')
      setNextPassword('')
      toast.success('密码已修改')
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const submitApply = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const nextReason = reason.trim()
    const nextContact = contact.trim()
    if (!nextReason || nextReason.length > 500) {
      toast.error('请填写申请理由，最长500字')
      return
    }
    if (!nextContact || nextContact.length > 100) {
      toast.error('请填写联系方式，最长100字')
      return
    }
    setSaving(true)
    try {
      const res = await clientApi.createLiveApply({ reason: nextReason, contact: nextContact })
      setApply(res.data ?? null)
      setReason('')
      setContact('')
      await loadProfile()
      toast.success('申请已提交')
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  if (!profile) return null
  const status = profile.streamer_apply_status || 'none'
  const tabs: Array<{ id: Tab; label: string }> = [
    { id: 'basic', label: '基本资料' },
    { id: 'password', label: '修改密码' },
    { id: 'history', label: '登录历史' },
  ]
  if (liveEnabled) tabs.push({ id: 'streamer', label: '主播' })

  return (
    <div className="grid gap-6 md:grid-cols-[12rem_1fr]">
      <div className="flex flex-col gap-1">
        {tabs.map((item) => (
          <Button
            key={item.id}
            variant={tab === item.id ? 'secondary' : 'ghost'}
            className="justify-start"
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </Button>
        ))}
      </div>
      <div>
        {tab === 'basic' ? (
          <form onSubmit={(e) => void saveProfile(e)} className="flex max-w-md flex-col gap-4">
            <div className="flex items-center gap-3">
              <Avatar>
                {profile.avatar ? <AvatarImage src={profile.avatar} alt="" /> : null}
                <AvatarFallback>{(profile.nickname?.[0] || profile.email?.[0] || 'U').toUpperCase()}</AvatarFallback>
              </Avatar>
              <div>
                <p className="font-medium">{profile.email}</p>
                <p className="text-xs text-muted-foreground">{profile.status === 1 ? '正常' : '禁用'}</p>
              </div>
            </div>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="nickname">昵称</FieldLabel>
                <Input id="nickname" value={nickname} maxLength={15} onChange={(e) => setNickname(e.target.value)} />
              </Field>
              <Button type="submit" className="w-fit" disabled={saving}>
                {saving ? <Spinner data-icon="inline-start" /> : null}
                保存
              </Button>
            </FieldGroup>
          </form>
        ) : null}
        {tab === 'password' ? (
          <form onSubmit={(e) => void savePassword(e)} className="max-w-md">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="current-password">当前密码</FieldLabel>
                <PasswordInput
                  id="current-password"
                  value={currentPassword}
                  maxLength={30}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="new-password">新密码</FieldLabel>
                <PasswordInput
                  id="new-password"
                  value={nextPassword}
                  minLength={5}
                  maxLength={30}
                  onChange={(e) => setNextPassword(e.target.value)}
                  required
                />
              </Field>
              <Button type="submit" className="w-fit" disabled={saving}>
                修改密码
              </Button>
            </FieldGroup>
          </form>
        ) : null}
        {tab === 'history' ? (
          historyLoading ? (
            <Spinner />
          ) : history.length === 0 ? (
            <p className="text-sm text-muted-foreground">暂无登录记录</p>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {history.map((item) => (
                <li key={item.id} className="flex flex-wrap justify-between gap-2 rounded-lg border border-border p-3">
                  <span>{item.ip || '未知 IP'}</span>
                  <span className="text-muted-foreground">{item.created_at}</span>
                  <span>{item.status === 1 ? '成功' : '失败'}</span>
                </li>
              ))}
            </ul>
          )
        ) : null}
        {tab === 'streamer' && liveEnabled ? (
          <div className="flex max-w-md flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm">主播状态</span>
              <Badge variant="secondary">{applyLabel[status]}</Badge>
              {profile.is_streamer ? (
                <Button size="sm" nativeButton={false} render={<Link href="/live/studio" />}>
                  进入工作室
                </Button>
              ) : null}
            </div>
            {apply?.review_remark ? <p className="text-sm text-muted-foreground">审核备注：{apply.review_remark}</p> : null}
            {!profile.is_streamer && (status === 'none' || status === 'rejected') ? (
              <form onSubmit={(e) => void submitApply(e)} className="flex flex-col gap-3">
                <Field>
                  <FieldLabel htmlFor="reason">申请理由</FieldLabel>
                  <Textarea id="reason" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="contact">联系方式</FieldLabel>
                  <Input id="contact" value={contact} maxLength={100} onChange={(e) => setContact(e.target.value)} />
                </Field>
                <Button type="submit" className="w-fit" disabled={saving}>
                  提交申请
                </Button>
              </form>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}

export default function ProfilePage() {
  return (
    <RequireAuth>
      <ProfileBody />
    </RequireAuth>
  )
}
