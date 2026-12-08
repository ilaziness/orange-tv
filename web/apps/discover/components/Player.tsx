'use client'

import { useEffect, useRef } from 'react'
import Artplayer from 'artplayer'

Artplayer.CONTEXTMENU = false

export type PlayerProps = {
  url: string
  type?: string
  poster?: string
  autoplay?: boolean
  isLive?: boolean
  startTime?: number
  onProgress?: (currentTime: number, duration: number) => void
}

function detectType(type: string | undefined, url: string): 'mp4' | 'm3u8' | 'flv' | undefined {
  const format = (type || '').toLowerCase()
  const src = url.toLowerCase()
  if (format === 'flv' || src.includes('.flv')) return 'flv'
  if (format === 'hls' || format === 'm3u8' || src.includes('.m3u8')) return 'm3u8'
  if (format === 'mp4' || src.includes('.mp4')) return 'mp4'
  return undefined
}

const EARLY_PLAYBACK_SECONDS = 5

/** Seek once, after metadata, without rebuilding the player when startTime arrives late. */
function seekToStart(art: Artplayer, startTime: number | undefined, applied: { current: boolean }) {
  if (applied.current || !startTime || startTime <= 1) return
  if ((art.currentTime || 0) > EARLY_PLAYBACK_SECONDS) {
    applied.current = true
    return
  }
  const duration = art.duration || 0
  if (duration <= 0) return
  if (duration <= startTime) {
    applied.current = true
    return
  }
  art.currentTime = startTime
  applied.current = true
}

export function Player({
  url,
  type,
  poster,
  autoplay = true,
  isLive = false,
  startTime,
  onProgress,
}: PlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const artRef = useRef<Artplayer | null>(null)
  const startApplied = useRef(false)
  const startTimeRef = useRef(startTime)
  const onProgressRef = useRef(onProgress)
  const urlRef = useRef(url)
  const loadedUrl = useRef('')
  startTimeRef.current = startTime
  onProgressRef.current = onProgress
  urlRef.current = url

  useEffect(() => {
    const el = containerRef.current
    const src = urlRef.current
    if (!el || !src) return

    let destroyed = false
    startApplied.current = false
    loadedUrl.current = src
    let hls: { destroy: () => void } | null = null
    let flv: {
      pause: () => void
      unload: () => void
      detachMediaElement: () => void
      destroy: () => void
    } | null = null
    const playerType = detectType(type, src)

    const destroyFlv = () => {
      if (!flv) return
      try {
        flv.pause()
        flv.unload()
        flv.detachMediaElement()
        flv.destroy()
      } catch {
        /* ignore player teardown errors */
      }
      flv = null
    }

    const art = new Artplayer({
      container: el,
      url: src,
      type: playerType,
      poster: poster || '',
      autoplay,
      isLive,
      playsInline: true,
      fullscreen: true,
      fullscreenWeb: true,
      setting: false,
      pip: false,
      mutex: true,
      autoPlayback: false,
      customType: {
        m3u8(video, nextSrc, player) {
          if (destroyed) return
          void import('hls.js').then(({ default: Hls }) => {
            if (destroyed) return
            if (Hls.isSupported()) {
              hls?.destroy()
              const instance = new Hls()
              hls = instance
              instance.loadSource(nextSrc)
              instance.attachMedia(video)
              let retries = 0
              instance.on(Hls.Events.ERROR, (_event, data) => {
                if (!data.fatal) return
                const recoverable =
                  data.type === Hls.ErrorTypes.NETWORK_ERROR || data.type === Hls.ErrorTypes.MEDIA_ERROR
                if (!recoverable || retries >= 3) {
                  instance.destroy()
                  if (hls === instance) hls = null
                  player.notice.show = '播放失败，请稍后重试'
                  return
                }
                retries += 1
                if (data.type === Hls.ErrorTypes.NETWORK_ERROR) instance.startLoad()
                else instance.recoverMediaError()
              })
              return
            }
            if (video.canPlayType('application/vnd.apple.mpegurl')) video.src = nextSrc
          })
        },
        flv(video, nextSrc) {
          if (destroyed) return
          void import('flv.js').then(({ default: flvjs }) => {
            if (destroyed) return
            destroyFlv()
            if (!flvjs.isSupported()) {
              video.src = nextSrc
              return
            }
            const instance = flvjs.createPlayer({ type: 'flv', url: nextSrc, isLive })
            flv = instance
            instance.attachMediaElement(video)
            instance.load()
          })
        },
      },
    })

    const onReady = () => {
      if (destroyed) return
      seekToStart(art, startTimeRef.current, startApplied)
    }
    art.on('video:loadedmetadata', onReady)
    art.on('video:durationchange', onReady)
    art.on('video:timeupdate', () => {
      onProgressRef.current?.(art.currentTime || 0, art.duration || 0)
    })
    artRef.current = art

    return () => {
      destroyed = true
      startApplied.current = false
      artRef.current = null
      hls?.destroy()
      hls = null
      destroyFlv()
      try {
        art.destroy(false)
      } catch {
        /* ignore */
      }
    }
  }, [autoplay, isLive, poster, type])

  useEffect(() => {
    const art = artRef.current
    if (!art || !url || loadedUrl.current === url) return
    loadedUrl.current = url
    void art.switchUrl(url).catch(() => undefined)
  }, [url])

  useEffect(() => {
    const art = artRef.current
    if (!art) return
    seekToStart(art, startTime, startApplied)
  }, [startTime])

  return <div ref={containerRef} className="aspect-video w-full bg-card" />
}
