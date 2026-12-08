'use client'

import { useCallback, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import type { ClientCategory, HistoryItem } from '@orange-tv/shared'
import { sanitizeSearchInput } from '@orange-tv/shared'
import {
  AlertCircleIcon,
  FilmIcon,
  FilterIcon,
  HeartIcon,
  HistoryIcon,
  LogOutIcon,
  MenuIcon,
  RadioIcon,
  SearchIcon,
  TvIcon,
  UserIcon,
} from 'lucide-react'
import { ThemeToggle } from '@/components/ThemeToggle'
import { pageShellClass } from '@/components/layout/page-shell'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { clientApi, errorMessage } from '@/lib/api'
import { formatTime, getHistory, type PlaybackHistoryItem } from '@/lib/playbackHistory'
import type { PublicSiteContext } from '@/lib/server-data'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/store/auth'

type HistoryEntry = {
  videoId: number
  sourceId: number
  episodeId: number
  progress: number
  title: string
}

function fromLocal(item: PlaybackHistoryItem): HistoryEntry {
  return {
    videoId: item.videoId,
    sourceId: item.sourceId,
    episodeId: item.episodeId,
    progress: item.progress,
    title: item.title,
  }
}

function fromRemote(item: HistoryItem): HistoryEntry {
  return {
    videoId: item.video_id,
    sourceId: item.play_source_id,
    episodeId: item.episode_id,
    progress: item.progress,
    title: item.title,
  }
}

function HistoryRows({
  loading,
  error,
  items,
  onOpen,
  moreHref,
  onMore,
}: {
  loading: boolean
  error: string
  items: HistoryEntry[]
  onOpen: (item: HistoryEntry) => void
  moreHref: string
  onMore: () => void
}) {
  if (loading && items.length === 0) {
    return (
      <div className="flex flex-col gap-2 p-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-8 w-full" />
        ))}
      </div>
    )
  }
  if (items.length === 0) {
    return (
      <Empty className="min-h-0 border-0 p-4">
        <EmptyHeader>
          <EmptyMedia variant="icon">{error ? <AlertCircleIcon /> : <HistoryIcon />}</EmptyMedia>
          <EmptyTitle>{error ? '加载失败' : '暂无播放历史'}</EmptyTitle>
          <EmptyDescription>{error || '观看记录将显示在这里'}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }
  return (
    <div className="flex flex-col gap-0.5">
      {items.map((item) => (
        <button
          key={`${item.videoId}_${item.sourceId}_${item.episodeId}`}
          type="button"
          className="flex cursor-pointer items-center justify-between gap-2 rounded px-3 py-2 text-left text-sm hover:bg-accent"
          onClick={() => onOpen(item)}
        >
          <span className="truncate">{item.title}</span>
          <span className="shrink-0 text-xs text-muted-foreground">{formatTime(item.progress)}</span>
        </button>
      ))}
      <Separator className="my-1" />
      <Button
        variant="ghost"
        size="sm"
        className="w-full justify-center"
        nativeButton={false}
        render={<Link href={moreHref} />}
        onClick={onMore}
      >
        查看更多
      </Button>
    </div>
  )
}

export function SiteHeader({
  site,
  categories,
}: {
  site: PublicSiteContext
  categories: ClientCategory[]
}) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const profile = useAuthStore((s) => s.profile)
  const logout = useAuthStore((s) => s.logout)
  const [keyword, setKeyword] = useState('')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [categoryOpen, setCategoryOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyList, setHistoryList] = useState<HistoryEntry[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState('')

  const selectedParentId = pathname === '/videos' ? Number(params.get('parent_category_id') || 0) : 0
  const selectedCategoryId = pathname === '/videos' ? Number(params.get('category_id') || 0) : 0
  const roots = categories.slice().sort((a, b) => a.sort_order - b.sort_order)
  const feature = site.feature
  const moreHref = profile ? '/history' : '/login'

  const loadHistory = useCallback(() => {
    if (profile) {
      setHistoryLoading(true)
      setHistoryError('')
      clientApi
        .listHistory(1)
        .then((res) => setHistoryList((res.data?.list || []).slice(0, 8).map(fromRemote)))
        .catch((err: unknown) => {
          const local = getHistory().slice(0, 8).map(fromLocal)
          setHistoryList(local)
          if (local.length === 0) setHistoryError(errorMessage(err))
        })
        .finally(() => setHistoryLoading(false))
      return
    }
    setHistoryLoading(false)
    setHistoryError('')
    setHistoryList(getHistory().slice(0, 8).map(fromLocal))
  }, [profile])

  const openPlay = (item: HistoryEntry) => {
    setHistoryOpen(false)
    setMobileOpen(false)
    router.push(`/play/${item.videoId}/${item.sourceId}/${item.episodeId}`)
  }

  const handleSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const q = keyword.trim()
    if (!q || q.length > 10) return
    router.push(`/videos?keyword=${encodeURIComponent(q)}&page=1`)
    setMobileOpen(false)
  }

  const searchForm = (
    <form onSubmit={handleSearch}>
      <InputGroup className="w-full md:w-64">
        <InputGroupInput
          placeholder="搜索影视"
          maxLength={10}
          value={keyword}
          onChange={(e) => setKeyword(sanitizeSearchInput(e.target.value))}
        />
        <InputGroupAddon align="inline-end">
          <Button type="submit" size="icon-sm" variant="nav">
            <SearchIcon data-icon="inline-start" />
            <span className="sr-only">搜索</span>
          </Button>
        </InputGroupAddon>
      </InputGroup>
    </form>
  )

  const logo = (
    <Link href="/" className="flex items-center gap-2">
      {site.logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={site.logo}
          alt={site.name}
          className="h-7 w-auto"
          onError={(e) => {
            e.currentTarget.style.display = 'none'
          }}
        />
      ) : (
        <FilmIcon className="size-5" />
      )}
      <span className="text-base font-bold">{site.name}</span>
    </Link>
  )

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm">
      <div className={cn(pageShellClass, 'flex h-14 items-center justify-between gap-4')}>
        <div className="flex items-center gap-4">
          {logo}
          <nav className="hidden items-center gap-1 md:flex">
            <Popover open={categoryOpen} onOpenChange={setCategoryOpen}>
              <PopoverTrigger
                render={
                  <Button variant="nav" size="lg">
                    <FilterIcon data-icon="inline-start" />
                    筛选
                  </Button>
                }
              />
              <PopoverContent align="start" className="w-80 p-4">
                {!roots.length ? (
                  <p className="text-sm text-muted-foreground">暂无分类</p>
                ) : (
                  <div className="flex flex-col gap-3">
                    {roots.map((root) => {
                      const subs = (root.children || []).slice().sort((a, b) => a.sort_order - b.sort_order)
                      return (
                        <div key={root.id} className="flex flex-col gap-1.5">
                          <Link
                            href={`/videos?parent_category_id=${root.id}&page=1`}
                            onClick={() => setCategoryOpen(false)}
                            className={cn(
                              'text-sm font-semibold',
                              selectedParentId === root.id ? 'text-primary' : 'hover:text-primary',
                            )}
                          >
                            {root.name}
                          </Link>
                          {subs.length ? (
                            <div className="flex flex-wrap gap-x-3 gap-y-1 pl-3">
                              {subs.map((sub) => (
                                <Link
                                  key={sub.id}
                                  href={`/videos?parent_category_id=${root.id}&category_id=${sub.id}&page=1`}
                                  onClick={() => setCategoryOpen(false)}
                                  className={cn(
                                    'text-sm',
                                    selectedCategoryId === sub.id
                                      ? 'text-primary'
                                      : 'text-muted-foreground hover:text-foreground',
                                  )}
                                >
                                  {sub.name}
                                </Link>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      )
                    })}
                  </div>
                )}
              </PopoverContent>
            </Popover>
            {feature.livetv_enabled ? (
              <Button variant="nav" size="lg" nativeButton={false} render={<Link href="/livetv" />}>
                <TvIcon data-icon="inline-start" />
                电视
              </Button>
            ) : null}
            {feature.live_enabled ? (
              <Button variant="nav" size="lg" nativeButton={false} render={<Link href="/live" />}>
                <RadioIcon data-icon="inline-start" />
                直播
              </Button>
            ) : null}
            {feature.live_enabled && profile?.is_streamer ? (
              <Button variant="nav" size="lg" nativeButton={false} render={<Link href="/live/studio" />}>
                开始直播
              </Button>
            ) : null}
          </nav>
        </div>

        <div className="hidden flex-1 justify-center md:flex">{searchForm}</div>

        <div className="flex items-center gap-2">
          <div className="hidden md:block">
            <Popover
              open={historyOpen}
              onOpenChange={(open) => {
                setHistoryOpen(open)
                if (open) loadHistory()
              }}
            >
              <PopoverTrigger
                render={
                  <Button variant="nav" size="lg">
                    <HistoryIcon data-icon="inline-start" />
                    历史
                  </Button>
                }
              />
              <PopoverContent align="end" className="w-72 p-2">
                <HistoryRows
                  loading={historyLoading}
                  error={historyError}
                  items={historyList}
                  onOpen={openPlay}
                  moreHref={moreHref}
                  onMore={() => setHistoryOpen(false)}
                />
              </PopoverContent>
            </Popover>
          </div>
          <ThemeToggle />
          <div className="hidden md:block">
            {profile ? (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button variant="nav" size="icon">
                      <Avatar size="sm">
                        {profile.avatar ? <AvatarImage src={profile.avatar} alt="" /> : null}
                        <AvatarFallback>
                          {(profile.nickname?.[0] || profile.email?.[0] || 'U').toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                    </Button>
                  }
                />
                <DropdownMenuContent align="end">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>{profile.nickname || profile.email}</DropdownMenuLabel>
                    <DropdownMenuItem render={<Link href="/profile" />}>
                      <UserIcon />
                      用户资料
                    </DropdownMenuItem>
                    <DropdownMenuItem render={<Link href="/favorites" />}>
                      <HeartIcon />
                      我的收藏
                    </DropdownMenuItem>
                    <DropdownMenuItem render={<Link href="/history" />}>
                      <HistoryIcon />
                      观看历史
                    </DropdownMenuItem>
                    {feature.live_enabled && profile.is_streamer ? (
                      <DropdownMenuItem render={<Link href="/live/studio" />}>
                        <RadioIcon />
                        开始直播
                      </DropdownMenuItem>
                    ) : null}
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => {
                      logout()
                      router.push('/')
                    }}
                  >
                    <LogOutIcon />
                    退出
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <div className="flex gap-2">
                <Button variant="nav-outline" size="lg" nativeButton={false} render={<Link href="/login" />}>
                  登录
                </Button>
                <Button variant="nav-outline" size="lg" nativeButton={false} render={<Link href="/register" />}>
                  注册
                </Button>
              </div>
            )}
          </div>

          <Sheet
            open={mobileOpen}
            onOpenChange={(open) => {
              setMobileOpen(open)
              if (open) loadHistory()
            }}
          >
            <SheetTrigger
              render={
                <Button variant="nav" size="icon" className="md:hidden">
                  <MenuIcon />
                  <span className="sr-only">菜单</span>
                </Button>
              }
            />
            <SheetContent side="right">
              <SheetHeader>
                <SheetTitle>导航菜单</SheetTitle>
              </SheetHeader>
              <div className="flex flex-col gap-4 overflow-y-auto p-4">
                {searchForm}
                <Separator />
                <div className="flex flex-col gap-1">
                  {feature.livetv_enabled ? (
                    <Button
                      variant="ghost"
                      className="justify-start"
                      nativeButton={false}
                      render={<Link href="/livetv" />}
                      onClick={() => setMobileOpen(false)}
                    >
                      电视
                    </Button>
                  ) : null}
                  {feature.live_enabled ? (
                    <Button
                      variant="ghost"
                      className="justify-start"
                      nativeButton={false}
                      render={<Link href="/live" />}
                      onClick={() => setMobileOpen(false)}
                    >
                      直播
                    </Button>
                  ) : null}
                  {roots.map((root) => (
                    <Button
                      key={root.id}
                      variant="ghost"
                      className="justify-start"
                      nativeButton={false}
                      render={<Link href={`/videos?parent_category_id=${root.id}`} />}
                      onClick={() => setMobileOpen(false)}
                    >
                      {root.name}
                    </Button>
                  ))}
                </div>
                <Separator />
                <HistoryRows
                  loading={historyLoading}
                  error={historyError}
                  items={historyList}
                  onOpen={openPlay}
                  moreHref={moreHref}
                  onMore={() => setMobileOpen(false)}
                />
                <Separator />
                {profile ? (
                  <div className="flex flex-col gap-1">
                    <p className="px-2 text-sm font-medium">{profile.nickname || profile.email}</p>
                    <Button
                      variant="ghost"
                      className="justify-start"
                      nativeButton={false}
                      render={<Link href="/profile" />}
                      onClick={() => setMobileOpen(false)}
                    >
                      <UserIcon data-icon="inline-start" />
                      用户资料
                    </Button>
                    <Button
                      variant="ghost"
                      className="justify-start"
                      nativeButton={false}
                      render={<Link href="/favorites" />}
                      onClick={() => setMobileOpen(false)}
                    >
                      <HeartIcon data-icon="inline-start" />
                      我的收藏
                    </Button>
                    <Button
                      variant="ghost"
                      className="justify-start"
                      nativeButton={false}
                      render={<Link href="/history" />}
                      onClick={() => setMobileOpen(false)}
                    >
                      <HistoryIcon data-icon="inline-start" />
                      观看历史
                    </Button>
                    <Button
                      variant="ghost"
                      className="justify-start"
                      onClick={() => {
                        logout()
                        setMobileOpen(false)
                        router.push('/')
                      }}
                    >
                      <LogOutIcon data-icon="inline-start" />
                      退出
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <Button
                      nativeButton={false}
                      render={<Link href="/login" />}
                      onClick={() => setMobileOpen(false)}
                    >
                      登录
                    </Button>
                    <Button
                      variant="outline"
                      nativeButton={false}
                      render={<Link href="/register" />}
                      onClick={() => setMobileOpen(false)}
                    >
                      注册
                    </Button>
                  </div>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  )
}
