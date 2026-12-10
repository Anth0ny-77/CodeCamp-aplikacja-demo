#!/usr/bin/env sh
# Aktualizacja: pobiera nowy kod z GitHuba i przebudowuje kontener.
# Jeśli jest plik .env z kluczem Tailscale – wersja z Tailscale, w przeciwnym razie zwykła (localhost:3000).
set -e
cd "$(dirname "$0")"
git pull --ff-only
if grep -qE '^TS_AUTHKEY=tskey-auth-[A-Za-z0-9]' .env 2>/dev/null; then
  docker compose -f docker-compose.tailscale.yml up -d --build
else
  docker compose up -d --build
fi
