import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: '页面不存在',
  robots: { index: false, follow: false },
}

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
      <h1 className="text-2xl font-bold">页面不存在</h1>
      <p className="text-sm text-muted-foreground">你访问的页面可能已下线或地址有误</p>
      <Link href="/" className="text-primary underline-offset-4 hover:underline">
        返回首页
      </Link>
    </div>
  )
}
