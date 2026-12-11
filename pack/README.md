# Orange TV 发布包

技术支持 QQ：

![技术支持 QQ](ad_qq.png)

## 目录

```text
.
├── orange-tv                  # 后端（Linux）
├── orange-tv.exe              # 后端（Windows）
├── configs/
│   └── config.prod.yaml       # 配置文件
├── migrations/                # 数据库迁移
├── web/
│   ├── client/                # 用户端
│   ├── admin/                 # 管理端
│   └── discover/              # 可选，便于搜索引擎收录
├── nginx/
│   ├── nginx.conf             # 用户端 80、管理端 81
│   ├── discover.conf          # Discover 容器使用，不用改
│   └── discover-bare.conf     # 裸机启用 Discover 时，和 nginx.conf 一起用
├── .env.example               # Docker 环境变量示例
├── Dockerfile
├── Dockerfile.discover
├── docker-compose.yml
├── docker-entrypoint.sh
├── discover-entrypoint.sh
├── discover-start.sh          # 裸机启动 Discover（Linux / macOS）
├── discover-start.cmd         # 裸机启动 Discover（Windows）
├── ad_qq.png                  # 技术支持 QQ 二维码
└── README.md
```

## 改前端的后端地址

默认请求本站的 `/api`，一般不用改。前端和后端不在同一地址时，编辑：

```text
web/client/config.js
web/admin/config.js
```

```js
window.__ORANGE_TV_CONFIG__ = {
  apiBaseUrl: 'https://api.example.com', // 不要带 /api
}
```

保存后刷新页面。留空表示仍用本站。

## 添加到主屏幕

只有用户端可以添加到主屏幕。手机上安装需要 HTTPS。站点更新后，用户点「刷新」才会换成新版本。

## 方式一：Docker Compose（推荐）

服务器需要已安装 Docker。

```sh
cp .env.example .env
# 按需修改数据库账号、JWT_SECRET、端口

docker compose up -d
docker compose logs -f app
```

首次启动会自动建库并迁移。然后按下面「管理员账号」创建账号。

- 用户端：`http://<host>:80`
- 管理端：`http://<host>:81`

需要搜索引擎收录时，见文末「Discover」。

```sh
# 停止
docker compose down

# 启用过 Discover 时，用这条才能一起停掉
docker compose --profile discover down

# 停止并清空数据库
docker compose --profile discover down -v
```

## 方式二：裸机（Linux）

1. 编辑 `configs/config.prod.yaml`，填好数据库。
2. 迁移并启动：

   ```sh
   ./orange-tv migrate up -c configs/config.prod.yaml
   ./orange-tv serve -c configs/config.prod.yaml
   ```

3. 把 `nginx/nginx.conf` 放到 nginx 的配置目录（如 `/etc/nginx/conf.d/`），把里面的网站目录改成 `web/client`、`web/admin` 的实际路径，然后 `nginx -s reload`。

在管理后台「公开站点根地址」填用户端对外网址，例如 `https://example.com`。

## 方式三：裸机（Windows）

1. 编辑 `configs\config.prod.yaml`，填好数据库。
2. 迁移并启动：

   ```sh
   orange-tv.exe migrate up -c configs\config.prod.yaml
   orange-tv.exe serve -c configs\config.prod.yaml
   ```

3. 用 IIS 或其他 Web 服务器托管 `web\client` 和 `web\admin`，把 `/api` 转到 `http://127.0.0.1:8080`。`robots.txt`、`sitemap.xml` 也转到后端。可参考 `nginx\nginx.conf`。

## 方式四：不用 Compose，单独构建镜像

自己准备 MySQL 时：

```sh
docker build -t orange-tv:1.0.0 .

docker run -d -p 80:80 -p 81:81 \
  -e DATABASE_HOST=<mysql-host> -e DATABASE_USER=<user> \
  -e DATABASE_PASSWORD=<password> -e DATABASE_NAME=orange_tv \
  -e JWT_SECRET=<your-jwt-secret-at-least-32-bytes> \
  orange-tv:1.0.0
```

要换成自己的配置文件时，加上 `-v $(pwd)/configs:/app/configs`。

## 管理员账号

迁移完成后创建管理员，才能登录管理端。用户名 3–50 个字符，密码 6–72 个字符，邮箱可选。

```sh
# Docker
docker compose exec app /app/orange-tv admin create --username admin --password your_password --email admin@example.com

# Linux
./orange-tv admin create --username admin --password your_password --email admin@example.com -c configs/config.prod.yaml

# Windows
orange-tv.exe admin create --username admin --password your_password --email admin@example.com -c configs\config.prod.yaml
```

成功后即可用该账号登录 `http://<host>:81`。

## 访问地址

| 端口 | 用途 |
| ---- | ---- |
| 80   | 用户端 |
| 81   | 管理端 |
| 8080 | 后端，不用对外开放 |

## 源码

[github.com/ilaziness/orange-tv](https://github.com/ilaziness/orange-tv)

## Discover（可选，便于搜索引擎收录）

80 端口的用户端不方便搜索引擎收录正文。需要收录时再启用 Discover，内容和用户端是同一套站点。

### Docker

在 `.env` 里可改 `DISCOVER_PORT`（默认 82），然后：

```sh
docker compose --profile discover up -d --build
```

打开 `http://<host>:82`。

```sh
# 只停 Discover，站点继续运行
docker compose --profile discover stop discover

# 和整站一起停
docker compose --profile discover down
```

### 裸机

本机需要 Node.js 20 或更高。后端启动后，另开一个终端：

```sh
# Linux / macOS
./discover-start.sh

# Windows
discover-start.cmd
```

关掉这个窗口，Discover 就停。放后台：

```sh
nohup ./discover-start.sh >/var/log/orange-tv-discover.log 2>&1 &
```

把 `nginx/discover-bare.conf` 和 `nginx/nginx.conf` 放在同一配置目录，然后 `nginx -s reload`。页面在 82 端口。

管理后台「公开站点根地址」填 Discover 的对外网址，例如 `https://example.com`。

换后端地址时，编辑 `web/discover/public/config.js`，写法和上面的 `config.js` 一样。
