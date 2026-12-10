#!/usr/bin/env sh
# Aktualizacja na serwerze: pobiera nowy kod z GitHuba i przebudowuje kontener.
# Plik .env zostaje bez zmian.
set -e
cd "$(dirname "$0")"
git pull --ff-only
docker compose up -d --build
