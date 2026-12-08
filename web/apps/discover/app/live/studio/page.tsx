'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { ClientLiveCategory, ClientMyLiveRoom } from '@orange-tv/shared'
import { ApiError, isLiveMediaDisconnectError, LiveRoomStatusBanned, LiveRoomStatusLiving } from '@orange-tv/shared'
import { AlertCircleIcon } from 'lucide-react'
import { toast } from 'sonner'
import { RequireAuth } from '@/components/auth/RequireAuth'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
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

const statusLabel: Record<number, string> = {
  0: '空闲',
  1: '直播中',
  2: '已禁播',
}

function StudioBody() {
  const router = useRouter()
  const profile = useAuthStore((s) => s.profile)
  const settingsLoaded = useSettingsStore((s) => s.loaded)
  const liveEnabled = useSettingsStore((s) => s.feature.live_enabled)
  const [room, setRoom] = useState<ClientMyLiveRoom | null>(null)
  const [categories, setCategories] = useState<ClientLiveCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [title, setTitle] = useState('')
  const [notice, setNotice] = useState('')
  const [categoryId, setCategoryId] = useState(0)
  const [subCategoryId, setSubCategoryId] = useState(0)

  const load = useCallback(async () => {
    ensureClientApiOrigin()
    setLoading(true)
    setError('')
    try {
      const [roomRes, catRes] = await Promise.all([clientApi.myLiveRoom(), clientApi.liveCategories()])
      const data = roomRes.data
      const cats = catRes.data || []
      setRoom(data || null)
      setCategories(cats)
      if (data) {
        setTitle(data.title || '')
        setNotice(data.notice || '')
        setCategoryId(cats.some((c) => c.id === data.category_id) ? data.category_id : 0)
        setSubCategoryId(data.sub_category_id || 0)
      }
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!settingsLoaded || !profile) return
    if (!liveEnabled) {
      router.replace('/')
      return
    }
    if (!profile.is_streamer) {
      router.replace('/profile')
      return
    }
    void load()
  }, [liveEnabled, load, profile, router, settingsLoaded])

  const children = categories.find((c) => c.id === categoryId)?.children || []

  const save = async () => {
    const nextTitle = title.trim()
    if (!nextTitle || nextTitle.length > 100) {
      toast.error('请填写标题，最长100字')
      return
    }
    if (notice.trim().length > 500) {
      toast.error('公告最长500字')
      return
    }
    if (!categoryId) {
      toast.error('请选择分类')
      return
    }
    if (children.length > 0 && !children.some((c) => c.id === subCategoryId)) {
      toast.error('请选择二级分类')
      return
    }
    setBusy(true)
    try {
      const res = await clientApi.updateMyLiveRoom({
        title: nextTitle,
        notice: notice.trim(),
        category_id: categoryId,
        sub_category_id: children.length ? subCategoryId : 0,
      })
      if (res.data) setRoom(res.data)
      toast.success('直播间资料已保存')
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const start = async () => {
    if (!categoryId) {
      toast.error('请选择分类')
      return
    }
    if (children.length > 0 && !children.some((c) => c.id === subCategoryId)) {
      toast.error('请选择二级分类')
      return
    }
    setBusy(true)
    try {
      const res = await clientApi.startLive({
        category_id: categoryId,
        sub_category_id: children.length ? subCategoryId : 0,
        title: title.trim() || undefined,
      })
      toast.success('已开播，请在 OBS 中推流')
      if (res.data) {
        setRoom((prev) =>
          prev
            ? {
                ...prev,
                status: res.data.status,
                stream_key: res.data.stream_key,
                push_server: res.data.push_server || prev.push_server,
                started_at: res.data.started_at,
                title: title.trim() || prev.title,
              }
            : prev,
        )
      }
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const stop = async () => {
    setBusy(true)
    try {
      await clientApi.stopLive()
      toast.success('已停播')
      await load()
    } catch (err) {
      if (isLiveMediaDisconnectError(err)) {
        toast.warning(err instanceof ApiError ? err.message : '直播已结束，但推流连接断开失败')
        await load()
      } else {
        toast.error(errorMessage(err))
      }
    } finally {
      setBusy(false)
    }
  }

  const copy = async (label: string, value: string) => {
    if (!value) {
      toast.error(`${label}为空`)
      return
    }
    try {
      await navigator.clipboard.writeText(value)
      toast.success(`已复制${label}`)
    } catch {
      toast.error('复制失败，请手动选择文本')
    }
  }

  if (!settingsLoaded || loading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner className="size-6" />
      </div>
    )
  }
  if (error) {
    return (
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertTitle>加载失败</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    )
  }
  if (!room) {
    return (
      <Alert>
        <AlertCircleIcon />
        <AlertTitle>暂无直播间</AlertTitle>
        <AlertDescription>主播资格已通过，但直播间尚未创建。</AlertDescription>
      </Alert>
    )
  }

  const living = room.status === LiveRoomStatusLiving
  const banned = room.status === LiveRoomStatusBanned

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">主播工作室</h1>
          <p className="text-sm text-muted-foreground">编辑直播间资料，配置 OBS 推流并开播</p>
        </div>
        <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/live" />}>
          观看直播
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border p-4">
        <span className="text-sm font-medium">房间状态</span>
        <Badge variant={living ? 'destructive' : 'secondary'}>{statusLabel[room.status] || '未知'}</Badge>
        {living ? (
          <Button variant="destructive" size="sm" disabled={busy} onClick={() => void stop()}>
            停播
          </Button>
        ) : (
          <Button size="sm" disabled={busy || banned} onClick={() => void start()}>
            开播
          </Button>
        )}
      </div>
      <FieldGroup className="gap-3">
        <Field>
          <FieldLabel htmlFor="live-title">标题</FieldLabel>
          <Input id="live-title" value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field>
          <FieldLabel htmlFor="live-notice">公告</FieldLabel>
          <Textarea id="live-notice" value={notice} maxLength={500} onChange={(e) => setNotice(e.target.value)} />
        </Field>
        <Field>
          <FieldLabel htmlFor="live-cat">分类</FieldLabel>
          <select
            id="live-cat"
            className="h-8 cursor-pointer rounded-lg border border-input bg-background px-2 text-sm"
            value={categoryId || ''}
            onChange={(e) => {
              setCategoryId(Number(e.target.value) || 0)
              setSubCategoryId(0)
            }}
          >
            <option value="">选择一级分类</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </Field>
        {children.length ? (
          <Field>
            <FieldLabel htmlFor="live-sub">二级分类</FieldLabel>
            <select
              id="live-sub"
              className="h-8 cursor-pointer rounded-lg border border-input bg-background px-2 text-sm"
              value={subCategoryId || ''}
              onChange={(e) => setSubCategoryId(Number(e.target.value) || 0)}
            >
              <option value="">选择二级分类</option>
              {children.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        <Button className="w-fit" disabled={busy} onClick={() => void save()}>
          保存资料
        </Button>
      </FieldGroup>
      <div className="flex flex-col gap-3 rounded-lg border border-border p-4 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="break-all">推流地址：{room.push_server || '开播后显示'}</span>
          <Button size="sm" variant="outline" onClick={() => void copy('推流地址', room.push_server)}>
            复制
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="break-all">推流密钥：{room.stream_key || '开播后显示'}</span>
          <Button size="sm" variant="outline" onClick={() => void copy('推流密钥', room.stream_key)}>
            复制
          </Button>
        </div>
      </div>
    </div>
  )
}

export default function LiveStudioPage() {
  return (
    <RequireAuth>
      <StudioBody />
    </RequireAuth>
  )
}
