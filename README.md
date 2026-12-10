# x

Szkielet aplikacji mobilnej (PWA) zbudowany na bazie Plan Makera, w wersji „bare bones”:

- **Mapa** (MapLibre + darmowe kafelki OpenFreeMap, bez klucza API) w odcieniach szarości, z przyciskiem „pokaż moją okolicę”. Pozycja jest pokazywana tylko na telefonie i nie trafia na serwer.
- **Pusta zakładka**, do wypełnienia własną treścią (`#view-empty` w `public/index.html`).
- **Konto demo** (kółko w prawym górnym rogu): ksywka, opis i zdjęcie profilowe. Dane są zapisane **tylko na tym telefonie** (localStorage przeglądarki), bez hasła, e-maila i serwera. Zdjęcie jest przycinane do 256 px i kodowane od nowa, więc znika EXIF/GPS. „Usuń konto” czyści wszystko. Konto nie przenosi się na inny telefon ani do innej przeglądarki.
- **Dolny pasek** jest zawsze widoczny: nie chowa się, nie ma gestów ani animacji przejść.
- Biały motyw, tylko szarości. Nazwa aplikacji wszędzie to „x”.
- Nie ma danych, kont na serwerze, bazy danych, czatu ani AI. Serwer tylko wysyła pliki i nagłówki bezpieczeństwa (CSP).

## Uruchomienie

Na komputerze (Node 22.13+):

```
npm install
npm start          # http://127.0.0.1:3000
```

Na telefonie przez prywatny HTTPS Tailscale (tak samo jak Plan Maker):

1. Skopiuj `.env.example` do `.env` i wpisz `TS_AUTHKEY`. Pliku `.env` nie wysyłaj nikomu i nie dodawaj do repo.
2. `docker compose up -d --build`
3. Otwórz `https://<TS_HOSTNAME>.<nazwa-sieci>.ts.net`. Funnel jest wyłączony, więc aplikacja nie jest publiczna.

Każda kolejna wersja: `update.cmd` na Windowsie albo `./update.sh` na Linuksie/macOS (oba robią `git pull` i `docker compose up -d --build`).

Jeśli Plan Maker działa w tym samym czasie, `TS_HOSTNAME` musi być inny (domyślnie `x-demo`).

## Gdzie co jest

| Co | Plik |
|---|---|
| Strona, zakładki, nazwa „x” | `public/index.html`, `public/manifest.webmanifest` |
| Wygląd (szarości, pasek) | `public/css/app.css` |
| Przełączanie zakładek | `public/js/app.js` |
| Konto demo | `public/js/profile.js` |
| Mapa i jej kolory, punkt startowy | `public/js/map.js` (`CENTER`, `ZOOM`, `GRAY`) |
| Serwer i nagłówki bezpieczeństwa | `server/index.js`, `server/security.js` |
| Ikony | `public/icons/` |

## Testy

```
npm test                # serwer: tytuł „x”, nagłówki, manifest, brak starych API
npm start & npm run screens   # przeglądarka: zrzuty iPhone/Android w test/e2e/out/
```

Mapa: © OpenStreetMap contributors (ODbL), OpenFreeMap, OpenMapTiles. Podpis jest w rogu mapy.
