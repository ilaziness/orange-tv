import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: '我的收藏',
  robots: { index: false, follow: false },
}

export default function FavoritesLayout({ children }: { children: React.ReactNode }) {
  return children
}
