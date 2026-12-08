export interface PlaybackHistoryItem {
  videoId: number
  sourceId: number
  episodeId: number
  progress: number
  title: string
  updatedAt: number
}

const STORAGE_KEY = 'orange_tv_playback_history'
const MAX_ITEMS = 10

function isHistoryItem(value: unknown): value is PlaybackHistoryItem {
  if (!value || typeof value !== 'object') return false
  const item = value as PlaybackHistoryItem
  return (
    Number.isInteger(item.videoId) &&
    item.videoId > 0 &&
    Number.isInteger(item.sourceId) &&
    item.sourceId > 0 &&
    Number.isInteger(item.episodeId) &&
    item.episodeId > 0 &&
    typeof item.progress === 'number' &&
    Number.isFinite(item.progress) &&
    item.progress >= 0 &&
    typeof item.title === 'string' &&
    typeof item.updatedAt === 'number' &&
    Number.isFinite(item.updatedAt)
  )
}

export function getHistory(): PlaybackHistoryItem[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isHistoryItem).slice(0, MAX_ITEMS)
  } catch {
    return []
  }
}

export function saveHistory(item: PlaybackHistoryItem): void {
  if (typeof window === 'undefined' || !isHistoryItem(item)) return
  try {
    const list = getHistory()
    const key = (it: PlaybackHistoryItem) => `${it.videoId}_${it.sourceId}_${it.episodeId}`
    const filtered = list.filter((it) => key(it) !== key(item))
    filtered.unshift(item)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered.slice(0, MAX_ITEMS)))
  } catch {
    // Ignore quota and private-mode storage failures.
  }
}

export function formatTime(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0
  const h = Math.floor(safe / 3600)
  const m = Math.floor((safe % 3600) / 60)
  const sec = safe % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(h)}:${pad(m)}:${pad(sec)}`
}
