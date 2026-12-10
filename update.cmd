@echo off
rem Aktualizacja na Windowsie: pobiera nowy kod z GitHuba i przebudowuje kontener.
rem Jesli jest plik .env z kluczem Tailscale - wersja z Tailscale, w przeciwnym razie zwykla (localhost:3000).
cd /d "%~dp0"
git pull --ff-only || exit /b 1
findstr /r /c:"^TS_AUTHKEY=tskey-auth-[A-Za-z0-9]" .env >nul 2>&1
if %errorlevel%==0 (
  docker compose -f docker-compose.tailscale.yml up -d --build
) else (
  docker compose up -d --build
)
