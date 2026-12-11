@echo off
REM 裸机启动 Discover。本机需已安装 Node.js 并在 PATH 中。
setlocal
cd /d "%~dp0"

if "%API_ORIGIN%"=="" set "API_ORIGIN=http://127.0.0.1:8080"
if "%PORT%"=="" set "PORT=3000"
if "%DISCOVER_BIND%"=="" set "DISCOVER_BIND=127.0.0.1"
set "HOSTNAME=%DISCOVER_BIND%"

cd /d "%~dp0web\discover"
node server.js
