# x – szablon aplikacji na hackathon

Gotowy szkielet mobilnej aplikacji webowej (PWA) do przerobienia na własny pomysł. Zawiera:

- **mapę** w odcieniach szarości (MapLibre + darmowe kafelki OpenFreeMap, bez klucza API) z przyciskiem „pokaż moją okolicę”;
- **pustą zakładkę** do wypełnienia;
- **konto demo** (kółko w prawym górnym rogu): ksywka, opis i zdjęcie profilowe zapisane tylko w przeglądarce na danym telefonie;
- dolny pasek zakładek, bezpieczne marginesy na notch, Dynamic Island i pasek gestów, ikonę i manifest PWA;
- serwer Node/Express z nagłówkami bezpieczeństwa (CSP).

Nie potrzebujesz żadnych kluczy, kont ani płatnych usług. Nazwa „x” to miejsce na nazwę Twojej aplikacji.

## Start w 1 minutę

**Opcja A: Node.js** (wersja 22.13 lub nowsza)
```
npm install
npm start
```
Otwórz http://localhost:3000. Najlepiej w trybie telefonu w przeglądarce: F12, a potem ikonka telefonu.

**Opcja B: Docker**
```
docker compose up -d --build
```
Też http://localhost:3000.

### Na telefonie
- **Ta sama sieć Wi-Fi:** uruchom `HOST=0.0.0.0 npm start` (w Windows cmd: `set HOST=0.0.0.0 && npm start`) i otwórz na telefonie `http://<IP-komputera>:3000`. Uwaga: przez zwykłe `http` telefon nie udostępni lokalizacji, bo przeglądarki pozwalają na nią tylko przez HTTPS albo na `localhost`. Reszta działa.
- **HTTPS bez publikowania w internecie** (lokalizacja i instalacja jako aplikacja): wersja z Tailscale. Każdy używa **własnego** konta i klucza Tailscale:
  1. skopiuj `.env.example` do `.env` i wpisz swój klucz;
  2. uruchom `docker compose -f docker-compose.tailscale.yml up -d --build`;
  3. otwórz `https://x-demo.<twoja-sieć>.ts.net` na telefonie z włączonym Tailscale.

  Pliku `.env` nie wysyłaj nikomu, a w repo go nie ma (`.gitignore`).

## Jak przerobić szablon

| Chcę… | Gdzie |
|---|---|
| zmienić nazwę „x” | `public/index.html` (tytuł, nagłówek `.brand`, `apple-mobile-web-app-title`) i `public/manifest.webmanifest` (`name`, `short_name`) |
| zmienić kolory | zmienne na górze `public/css/app.css` (`--bg`, `--text`, `--accent`…), kolory mapy w `public/js/map.js` (`GRAY`) |
| ustawić miasto na mapie | `public/js/map.js`: `CENTER` (długość, szerokość) i `ZOOM` |
| wypełnić pustą zakładkę | sekcja `#view-empty` w `public/index.html` (albo budowanie treści w JS) |
| dodać zakładkę | nowa sekcja `<section id="view-NAZWA" class="view" hidden>` i link `<a href="#/NAZWA" class="tab" data-tab="NAZWA">` w `index.html`, nazwa w `VIEWS` w `public/js/app.js`, liczba kolumn w `.tabs` w `app.css` |
| dodać pola do konta | `public/js/profile.js` (dane w `localStorage` pod kluczem `x.profile`) |
| dodać pinezki na mapę | `public/js/map.js`: `new maplibregl.Marker().setLngLat([lon, lat]).addTo(map)` |
| dodać API na serwerze | `server/index.js`: np. `app.get('/api/...', ...)` przed ostatnią trasą (`app.get(/^\/(?!vendor\/).*/ …)`) |
| podmienić ikonę | `public/icons/` (SVG + PNG 192/512/maskable i apple-touch-icon 180 px) |

Po zmianie plików JS/CSS podbij `VERSION` w `public/sw.js`. Wtedy telefony z zainstalowaną aplikacją pobiorą nową wersję. Service worker działa tylko przez HTTPS.

## Zasady, które warto zostawić
- **Lokalizacja** jest pokazywana tylko na telefonie i nie trafia na serwer. Jeśli zaczniesz ją wysyłać, napisz o tym użytkownikom.
- **Konto demo** nie jest prawdziwym kontem: bez hasła, tylko na jednym urządzeniu. Do prawdziwych kont potrzebujesz serwera z bazą i bezpiecznym logowaniem.
- **Zdjęcie profilowe** jest przycinane i kodowane od nowa w przeglądarce, więc usuwa dane o miejscu zrobienia (EXIF/GPS).
- **CSP** (`server/security.js`) blokuje skrypty z obcych domen. Jeśli dodajesz zewnętrzną usługę, dopisz jej domenę świadomie.
- **Podpis mapy** (© OpenStreetMap, OpenFreeMap, OpenMapTiles) musi zostać, bo wymaga go licencja danych.

## Testy
```
npm test                       # serwer: tytuł, nagłówki, manifest
npm start                      # w drugim oknie:
npm run screens                # przeglądarka (Playwright): zrzuty iPhone/Android w test/e2e/out/
```

## Struktura
```
server/          serwer (Express) i nagłówki bezpieczeństwa
public/          aplikacja: index.html, css/, js/ (app, map, profile), icons/, manifest, sw.js
test/            testy serwera i zrzuty ekranu
docker-compose.yml             zwykłe uruchomienie (localhost:3000)
docker-compose.tailscale.yml   opcjonalnie: HTTPS na telefon przez Tailscale (własny klucz)
```
