@echo off
rem Aktualizacja na Windowsie: pobiera nowy kod z GitHuba i przebudowuje kontener.
rem Plik .env zostaje bez zmian.
cd /d "%~dp0"
git pull --ff-only || exit /b 1
docker compose up -d --build
