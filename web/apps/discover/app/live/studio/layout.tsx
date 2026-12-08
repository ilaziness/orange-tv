import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: '主播工作室',
  robots: { index: false, follow: false },
}

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return children
}
