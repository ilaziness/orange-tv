'use client'

import { useEffect, useMemo, useState } from 'react'
import type { ClientLiveTVChannel } from '@orange-tv/shared'
import { ChevronRightIcon, TvIcon } from 'lucide-react'
import { Player } from '@/components/Player'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { clientApi } from '@/lib/api'
import { ensureClientApiOrigin } from '@/lib/api-origin'
import { cn } from '@/lib/utils'

function ChannelLogo({ name, logo }: { name: string; logo?: string }) {
  const [error, setError] = useState(false)
  if (!logo || error) {
    return (
      <span className="flex size-6 items-center justify-center rounded-md bg-muted">
        <TvIcon className="text-muted-foreground" />
      </span>
    )
  }
  return (
    <span className="flex size-6 items-center justify-center rounded-md bg-muted p-1">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={logo} alt={name} className="max-h-full max-w-full object-contain" onError={() => setError(true)} />
    </span>
  )
}

export function LiveTVViewer({ channels }: { channels: ClientLiveTVChannel[] }) {
  const [selectedId, setSelectedId] = useState<number | null>(channels[0]?.id ?? null)
  const [expanded, setExpanded] = useState<string>(channels[0]?.category || '')
  const [src, setSrc] = useState('')

  const groups = useMemo(() => {
    const map = new Map<string, ClientLiveTVChannel[]>()
    for (const channel of channels) {
      const list = map.get(channel.category) || []
      list.push(channel)
      map.set(channel.category, list)
    }
    return Array.from(map.entries()).map(([category, items]) => ({
      category,
      channels: items.slice().sort((a, b) => a.sort_order - b.sort_order),
    }))
  }, [channels])

  const selected = channels.find((channel) => channel.id === selectedId) || null

  useEffect(() => {
    if (!selected) {
      setSrc('')
      return
    }
    ensureClientApiOrigin()
    setSrc(clientApi.livetvStreamUrl(selected.id))
  }, [selected])

  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col gap-4 lg:flex-row">
      <aside className="flex max-h-48 w-full shrink-0 flex-col gap-2 lg:h-full lg:max-h-none lg:w-56">
        <h2 className="text-base font-semibold">电视频道</h2>
        <div className="flex flex-1 flex-col gap-1 overflow-y-auto pr-1">
          {groups.map((group) => {
            const open = expanded === group.category
            return (
              <Collapsible key={group.category} open={open} onOpenChange={() => setExpanded(open ? '' : group.category)}>
                <CollapsibleTrigger
                  render={
                    <Button variant="ghost" className={cn('w-full justify-start gap-2', open && 'bg-muted')}>
                      <ChevronRightIcon className={cn('transition-transform', open && 'rotate-90')} />
                      <span className="truncate">{group.category}</span>
                      <span className="ml-auto text-xs text-muted-foreground">{group.channels.length}</span>
                    </Button>
                  }
                />
                <CollapsibleContent>
                  <div className="flex flex-col pl-6">
                    {group.channels.map((channel) => (
                      <Button
                        key={channel.id}
                        variant="ghost"
                        className={cn(
                          'w-full justify-start gap-2.5 px-2',
                          channel.id === selectedId && 'bg-primary/10 text-primary hover:bg-primary/10 hover:text-primary',
                        )}
                        onClick={() => {
                          setSelectedId(channel.id)
                          setExpanded(channel.category)
                        }}
                      >
                        <ChannelLogo name={channel.name} logo={channel.logo} />
                        <span className="truncate">{channel.name}</span>
                      </Button>
                    ))}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            )
          })}
        </div>
      </aside>
      <section className="flex min-h-0 flex-1 flex-col gap-4">
        {selected && src ? (
          <>
            <div className="overflow-hidden rounded-xl border border-border">
              <Player url={src} type={selected.format || 'hls'} isLive autoplay />
            </div>
            <div className="flex flex-col gap-2">
              <h1 className="text-xl font-bold">{selected.name}</h1>
              {selected.description ? <p className="text-sm text-muted-foreground">{selected.description}</p> : null}
            </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">请选择频道</p>
        )}
      </section>
    </div>
  )
}
