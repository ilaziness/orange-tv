import type { NextConfig } from 'next'
import path from 'node:path'

// next build loads this file as CJS. import.meta makes Node treat the transpiled
// config as ESM (`exports is not defined`), so resolve the app dir from cwd.
const appDir = process.cwd()
const proxyTarget = process.env.API_ORIGIN || process.env.DEV_PROXY_TARGET || 'http://127.0.0.1:8080'

const nextConfig: NextConfig = {
  output: 'standalone',
  // Monorepo lockfile lives in `web/`. Standalone is emitted under
  // `.next/standalone/apps/discover/`; `make pack` flattens that next to
  // `node_modules` so the release dir is a normal Next.js app.
  outputFileTracingRoot: path.join(appDir, '../..'),
  cacheComponents: true,
  partialPrefetching: true,
  // Dev browser may open via 127.0.0.1 while Next binds as localhost.
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
  transpilePackages: ['@orange-tv/shared'],
  turbopack: {
    root: path.join(appDir, '../..'),
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  images: {
    unoptimized: true,
  },
  async rewrites() {
    return [
      { source: '/api/:path*', destination: `${proxyTarget}/api/:path*` },
      { source: '/robots.txt', destination: `${proxyTarget}/robots.txt` },
      { source: '/llms.txt', destination: `${proxyTarget}/llms.txt` },
      { source: '/sitemap.xml', destination: `${proxyTarget}/sitemap.xml` },
      { source: '/sitemaps/:path*', destination: `${proxyTarget}/sitemaps/:path*` },
    ]
  },
}

export default nextConfig
