@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

set "HOST=127.0.0.1"
set "PORT=8000"

:parse_args
if "%~1"=="" goto run_server
if /i "%~1"=="-address" (
  set "HOST=%~2"
  shift
  shift
  goto parse_args
)
if /i "%~1"=="-port" (
  set "PORT=%~2"
  shift
  shift
  goto parse_args
)
shift
goto parse_args

:run_server
node --watch-path=yori\server.mjs --watch-path=yori\app.js yori\server.mjs
