#!/bin/sh
# discover 容器入口：启动 Next.js，再由本容器内的 nginx 对外提供页面。
# /api 与 SEO 文件转到同一网络里 app 容器的 8080。
set -e

echo "[discover] starting Next.js"
/app/discover-start.sh &
DISCOVER_PID=$!

sleep 2
if ! kill -0 "$DISCOVER_PID" 2>/dev/null; then
    echo "[discover] ERROR: Next.js process exited during startup" >&2
    wait "$DISCOVER_PID"
    exit 1
fi

echo "[discover] starting nginx"
exec nginx -g 'daemon off;'
