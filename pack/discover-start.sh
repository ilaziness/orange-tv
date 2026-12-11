#!/bin/sh
# 裸机启动 Discover。本机需已安装 Node.js。
set -e

ROOT="$(CDPATH= cd -- "$(dirname "$0")" && pwd)"
APP_DIR="$ROOT/web/discover"

export API_ORIGIN="${API_ORIGIN:-http://127.0.0.1:8080}"
export PORT="${PORT:-3000}"
export HOSTNAME="${DISCOVER_BIND:-127.0.0.1}"

cd "$APP_DIR"
exec node server.js
