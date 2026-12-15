# agents.md — Orange TV 前端 Monorepo AI 编码指南

> 本文件仅保留每次任务都需要的关键信息。详细内容按需查阅相关 `README.md` 与源码，避免重复加载。

## 项目概述

Orange TV 前端为 monorepo，使用 workspaces 管理。

| 类别   | 技术                      |
| ------ | ------------------------- |
| 框架   | React 19 + TypeScript 7   |
| 构建   | Vite 8（client/admin）；Next.js 16（discover） |
| 路由   | React Router 8（client/admin）；App Router（discover） |
| 状态   | Zustand 5                 |
| 样式   | Tailwind CSS 4 + CSS 变量 |
| 组件   | shadcn/ui (base-nova)     |
| 校验   | Zod（管理端表单）         |
| Linter | Oxlint |
| 包管理 | npm workspaces            |

目录：

```text
web/
├── apps/client     # 用户端 SPA（端口 5173）
├── apps/discover   # Discover 用户端（Next.js，端口 3000，服务端渲染）
├── apps/admin      # 管理端（端口 5174）
└── packages/shared # 共享类型与 API 工具
```

三应用职责：

| 应用 | 包名 | 定位 |
| ---- | ---- | ---- |
| client | `@orange-tv/client` | Vite SPA 用户端（含 PWA） |
| discover | `@orange-tv/discover` | Discover 用户端；公开页在服务端渲染，登录和播放等页在浏览器渲染 |
| admin | `@orange-tv/admin` | 管理端 SPA |

开发服务器将 `/api` 代理到后端（client/admin：`VITE_DEV_PROXY_TARGET`；discover：`DEV_PROXY_TARGET` / Next rewrites，默认 `http://127.0.0.1:8080`）。

API 前缀：

- 用户端：`/api/client/v1`
- 管理端：`/api/admin/v1`

### API 地址配置

| 场景 | 做法 |
| ---- | ---- |
| 开发切换后端（SPA） | 改 `web/.env.development` 的 `VITE_DEV_PROXY_TARGET`，或设 `VITE_API_BASE_URL` 直连 |
| 开发切换后端（discover） | 改 `apps/discover/.env.development` 的 `API_ORIGIN` / `DEV_PROXY_TARGET`；浏览器侧可用 `NEXT_PUBLIC_API_BASE_URL` 或 `public/config.js` |
| 打包前写死生产 API | SPA：改 `web/.env.production` 的 `VITE_API_BASE_URL`；discover：构建/运行时设 `API_ORIGIN`（SSR 必填绝对 origin） |
| 打包后改 API | 编辑产物 `web/client/config.js`、`web/admin/config.js`、`web/discover/public/config.js` 的 `apiBaseUrl` |

优先级（浏览器）：运行时 `config.js` > 构建时 env > 同源相对路径。只填 origin，不要带 `/api`。  
**discover SSR**：服务端不能依赖 `config.js`，必须配置 `API_ORIGIN`（或 `NEXT_PUBLIC_API_BASE_URL`）为后端绝对地址。

### discover 按页渲染策略

原则：公开页才在服务端输出 HTML 和元数据；登录、播放等页在浏览器渲染，不把整站都做成服务端渲染。

| 路由 | 公开页 | 渲染 |
| ---- | ---- | ---- |
| `/`、`/videos`、`/video/[id]` | 是 | SSR + metadata（详情含 JSON-LD） |
| `/live`、`/livetv` | 可 | SSR 壳 + Client 交互 |
| `/play/...`、`/live/[id]` | 否 | CSR / 混合；`noindex` |
| `/login`、`/register`、用户中心、`/live/studio` | 否 | CSR；`noindex` |

robots/sitemap/llms 仍由 Go 后端提供；Next / nginx 只反代，不实现业务。

### discover favicon

- Next.js App Router 约定：`apps/discover/app/favicon.ico` 会自动作为站点 `/favicon.ico` 提供，并写入页面 metadata；浏览器标签页、书签、部分爬虫/预览也会默认请求该路径。
- **禁止删除** `app/favicon.ico`。换品牌图标时用产品 logo **原地替换**该文件（导出 `.ico`，建议含 16/32/48），不要改成只依赖 `public/favicon.svg`、或删掉 ico 再改用 `app/icon.svg` 等替代方案。
- `public/favicon.svg`、`public/apple-touch-icon.png` 可与 client 对齐保留，但不能替代 `app/favicon.ico` 对 `/favicon.ico` 的兜底。

## npm run 命令说明

所有命令在 `web/` 目录下执行。

### 根目录（Monorepo 级别）

| 命令                       | 说明                                                |
| -------------------------- | --------------------------------------------------- |
| `npm run dev:client`       | 启动用户端 SPA（端口 5173）                         |
| `npm run dev:discover`     | 启动用户端 SSR（端口 3000）                         |
| `npm run dev:admin`        | 启动管理端开发服务器（端口 5174）                   |
| `npm run build`            | 构建 shared → client → admin → discover（全量）     |
| `npm run build:client`     | 仅构建用户端 SPA                                    |
| `npm run build:discover`   | 仅构建用户端 SSR                                    |
| `npm run build:admin`      | 仅构建管理端                                        |
| `npm run lint`             | 对 client + admin + discover 执行检查               |
| `npm run lint:client`      | 仅检查用户端 SPA                                    |
| `npm run lint:discover`    | 仅检查用户端 SSR                                    |
| `npm run lint:admin`       | 仅检查管理端                                        |
| `npm run lint:fix`         | 自动修复 lint 问题                                  |
| `npm run typecheck`        | 对 shared + client + admin + discover 类型检查      |
| `npm run format`           | 使用 Prettier 格式化整个 monorepo                   |
| `npm run format:check`     | 检查当前代码是否符合 Prettier 风格                  |

### 子包级别

在各子包目录下可直接运行：

| 命令                | 适用包                         | 说明                                          |
| ------------------- | ------------------------------ | --------------------------------------------- |
| `npm run dev`       | client / admin / discover      | 启动开发服务器                                |
| `npm run build`     | client / admin                 | `tsc -b` + `vite build`                       |
| `npm run build`     | discover                       | `next build`（standalone）                    |
| `npm run build`     | shared                         | `tsc --noEmit` 类型检查（无产物输出）         |
| `npm run lint`      | client / admin                 | Oxlint 检查                                   |
| `npm run lint`      | discover                       | Oxlint 检查                                   |
| `npm run typecheck` | client / admin / shared / discover | TypeScript 类型检查                        |
| `npm run preview`   | client / admin                 | Vite 本地预览构建产物                         |
| `npm run start`     | discover                       | 启动 Next 生产服务                            |

## 核心规则（始终遵守）

1. **格式化与检查**：`npm run lint` 和 `npm run typecheck` 必须通过；提交前执行 `npm run build`
2. **TypeScript**：禁用隐式 `any`，函数与组件参数必须带类型；优先从 `@orange-tv/shared` 复用类型
3. **组件**：函数组件 + Hooks；优先使用 shadcn/ui 官方组件与项目已有 `@/components/ui`，不重复造基础组件。`components/ui/` 下组件文件使用小写，业务组件与页面使用 PascalCase
4. **shadcn 组件安装**：
   - client/admin：在对应目录执行 `npx --yes shadcn@latest add <component> -y`，CLI 可能写到 `<app>/@/components/ui/`，需移到 `<app>/src/components/ui/` 并删除 `@/`
   - discover：在 `apps/discover` 执行同样命令（`rsc: true`），整理到 `components/ui/`（无 `src/`）
5. **状态管理**：全局状态用 Zustand（client/admin：`src/store/*`；discover：`store/*`），局部状态用 `useState` / `useReducer`
6. **API 调用**：统一通过 `@orange-tv/shared` 的 `apiGet` / `apiPost` / `apiPut` / `apiDelete`；不要在页面内直接写 `fetch`
7. **路径别名**：`@` 指向当前应用源码根（client/admin 为 `src`；discover 为应用根），`@orange-tv/shared` 指向共享包入口；不要使用相对路径跨层引用；**禁止** client / admin / discover 互相 import 源码
8. **样式**：Tailwind CSS 4 工具类优先；主题变量通过 CSS 变量管理，禁止硬编码色值
9. **可点击指针**：凡鼠标可点击的交互元素，悬停时必须显示手型指针（`cursor-pointer`）；禁用态用 `disabled:cursor-not-allowed`
10. **路由**：
    - client/admin：React Router v8，路由集中配置在 `src/routes.tsx`；新页面放在 `src/pages/<模块>/`
    - discover：Next.js App Router 文件路由（`app/`）；按上表选择 SSR/CSR
11. **依赖管理**：新增依赖在每个应用或 `packages/shared` 的 `package.json` 中声明；使用 `npm install -w <workspace>`，不要手动改 lock 文件；discover 新依赖优先 `@latest`
12. **修改后验证**：`npm run lint && npm run typecheck && npm run build`
13. **外部输入边界验证**：处理 HTTP 响应、表单输入、URL 参数、localStorage 等外部数据时验证边界；无效输入应给出明确用户提示并阻止继续处理
14. **文件拆分**：单个源文件超过 1000 行时，应合理拆分为多个文件

## 按需查阅

| 主题       | 文件                                                         | 何时阅读                  |
| ---------- | ------------------------------------------------------------ | ------------------------- |
| 启动与脚本 | [README.md](README.md)                                       | 首次运行或新增脚本        |
| 后端规范   | [../AGENTS.md](../AGENTS.md)                                 | 涉及 API、errcode、数据库 |
| 用户端 SPA | [apps/client/package.json](apps/client/package.json)         | SPA 依赖与脚本            |
| 用户端 SSR | [apps/discover/package.json](apps/discover/package.json)     | discover 依赖与脚本       |
| 管理端配置 | [apps/admin/package.json](apps/admin/package.json)           | 管理端依赖与脚本          |
| 共享包入口 | [packages/shared/src/index.ts](packages/shared/src/index.ts) | API 工具与类型定义        |
| 部署       | [../docs/deployment.md](../docs/deployment.md)               | discover standalone / nginx |
