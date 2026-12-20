@echo off
title Social Spacellor
cd /d "%~dp0"
where python >nul 2>nul
if %errorlevel%==0 (
  echo Starting Social Spacellor at http://localhost:8080 ...
  start "" "http://localhost:8080"
  python -m http.server 8080
  goto :eof
)
where node >nul 2>nul
if %errorlevel%==0 (
  echo Starting Social Spacellor at http://localhost:8080 ...
  start "" "http://localhost:8080"
  node scripts\serve.mjs 8080
  goto :eof
)
echo Neither Python nor Node was found. Please install one of them, or serve this folder with any static web server.
pause
