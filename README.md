# Po lekcjach · Lublin w ruchu

Aplikacja mieszkańca na CodeCamp: szkolne obiekty sportowe po lekcjach. Powstała na bazie template’u `CodeCamp-aplikacja-demo`.

**To działające demo, nie system sprzedaży produkcyjnej.** Obiekty, adresy przypisane do szkół, ceny, zasady, dyżury i wyposażenie są przykładowe i wymagają weryfikacji. Zdjęcia Unsplash są ilustracyjne. Nie zakładamy, że MOSiR jest operatorem każdego obiektu.

## Uruchomienie

Node.js **22.13+** (wbudowany SQLite):

```sh
npm ci
npm start
```

Aplikacja: `http://localhost:3000`. Serwer domyślnie słucha na `0.0.0.0`, więc można wejść z telefonu w tej samej sieci przez `http://IP-KOMPUTERA:3000`. Kamera, lokalizacja i instalacja PWA na telefonie wymagają **HTTPS**. Opcjonalna konfiguracja Tailscale pozostaje w `docker-compose.tailscale.yml`; wymaga własnego klucza z `.env.example`.

```sh
docker compose up -d --build
```

SQLite zapisuje rezerwacje, skany, opaski, zgłoszenia i historię w `data/demo.sqlite`. Katalog ma osobno gospodarza, operatora i wymagany personel. W Dockerze dane zachowuje nazwany wolumin. `DATA_DIR` zmienia katalog danych; `HOST`, `PORT` i `TRUST_PROXY=1` konfigurują uruchomienie za zaufanym proxy. `DEMO_MODE=0` **wyłącza API**, nie uruchamia produkcyjnych płatności.

## Co działa

- Responsywny interfejs mieszkańca: lista i mapa Lublina, wyszukiwanie, filtry sportów, ulubione i lokalny profil.
- Dwa harmonogramy: w dni robocze szkoła blokuje godziny przed 16:00; operator udostępnia 9:00–21:00, z wyjątkiem szkoły. O 18:00 jest przerwa, a basen o 20:00 nie ma dyżuru ratownika. Rzeczywiste okna zależą również od daty, limitu i blokady technicznej. Wizyta trwa 50 minut, kolejne 10 minut jest buforem. Strefa: Europe/Warsaw.
- Rezerwacja miejsca na turze basenowej albo całej hali, kortu lub boiska; osobne limity uczestników i zasobów. Transakcje SQLite chronią limity, a klucz żądania zapewnia idempotencję rezerwacji.
- Dziesięciominutowa blokada, pełna cena i akceptacja zasad. Bezpłatna rezerwacja od razu aktywuje bilet.
- **Jawna symulacja płatności Droplabs**: rozpoczęcie, oczekiwanie, niepowodzenie i ponowienie w tej samej rezerwacji, potwierdzenie. Dopiero serwerowa akcja potwierdzenia demo wystawia QR. Nie zbieramy danych kart ani pieniędzy.
- Bilet z rzeczywistym, odczytywalnym QR demo, numerem, terminem, liczbą osób, instrukcją wejścia i szafki. Na ekranie startowym najbliższa wizyta ma przycisk „Pokaż kod wejścia”.
- Sprawdzenie właściwego obiektu, czasu, statusu i wykorzystania QR; transakcyjne zużycie biletu, także dla dwóch równoczesnych skanów. Grupa wchodzi razem, jednokrotnie. Stacja może jawnie symulować czas wizyty, bez pomijania pozostałych reguł.
- Zapis biletu offline w tej przeglądarce. Nie jest to weryfikacja offline: stan w bazie może się zmienić, a pracownik potrzebuje uzgodnionej procedury awaryjnej.
- Symulowane wydanie opaski/szafki i potwierdzony zwrot. Upływ rezerwacji nie zwalnia szafki ani jej nie otwiera. Po zwrocie szafka może zostać ponownie przydzielona.
- Zgłoszenie szkody z miejscem, opisem, opcjonalnym zdjęciem (pomniejszenie i ponowne kodowanie JPEG bez EXIF) i oznaczeniem zagrożenia. Etapy: Zgłoszona → Weryfikacja → Wyjaśnienia → Rozstrzygnięta. Bez automatycznych obciążeń.
- Wyłączenie zasobu odwołuje dotknięte rezerwacje, zachowuje historię i pokazuje mieszkańcowi informację o nowym terminie lub symulowanym zwrocie. Przywrócenie obiektu nie reaktywuje odwołanych biletów.
- Dane są wspólne dla urządzeń; aktualizacja ekranów biletów i stacji co 4 sekundy.

## Prezentacja na dwóch urządzeniach

1. Na telefonie mieszkańca otwórz aplikację, wybierz basen i **jutrzejszą 16:00 lub 17:00**. Wybierz liczbę osób, zaakceptuj zasady i zarezerwuj.
2. W płatności demo rozpocznij zakup. Możesz pokazać oczekiwanie, nieudaną próbę i ponowienie. Kliknij **„Symuluj potwierdzenie płatności”**. Pojawia się QR.
3. Na drugim urządzeniu otwórz **ten sam serwer**, trasę `/#/demo` („Stacja demonstracyjna” w pomocy/menu). Wybierz ten sam obiekt. Ponieważ bilet jest na jutro, zaznacz **„Symuluj czas wizyty”**.
4. Włącz kamerę (HTTPS i zgoda) i odczytaj QR z telefonu mieszkańca. Pierwszy skan pozwala wejść; powtórny jest odrzucany. Fallback bez kamery: wklejenie odczytanej treści QR `POLEKCJACH-DEMO:…`.
5. W sekcji wejść wydaj opaskę/szafkę. Mieszkaniec zobaczy numer na bilecie. Potwierdź zwrot i pustą szafkę.
6. Mieszkaniec zgłasza usterkę z ekranu biletu. Na stacji widać sprawę, kolejne etapy i możliwość przygotowania blokady zasobu.
7. Zarezerwuj kolejną wizytę, następnie wyłącz obiekt z podaniem powodu. Stacja pokazuje liczbę dotkniętych rezerwacji; mieszkaniec widzi odwołanie, dalsze kroki i status zwrotu demo.

**Stacja demonstracyjna jest celowo publiczna i udostępnia wszystkie dane demo.** Nie jest panelem operatora do pilotażu i nie ma uwierzytelniania pracowników. Nie wpisuj danych osobowych ani wrażliwych; używaj wyłącznie danych testowych. Identyfikator rezerwującego jest losowym ciasteczkiem HttpOnly/SameSite, a profil i ulubione pozostają w localStorage. Nie ma prawdziwego konta ani odzyskiwania po utracie przeglądarki.

## Co wymaga integracji przed pilotażem

- Zgody szkół, rzeczywiści gospodarze i operatorzy, ceny, regulaminy i zasady odpowiedzialności.
- Prawdziwe logowanie i odzyskiwanie rezerwacji; uprawnienia pracowników, audyt, ograniczenie dostępu do dokumentacji i polityka retencji.
- Droplabs: uzgodniona integracja serwerowa, testowe produkty i limity, wiarygodne potwierdzenie statusu, idempotencja zdarzeń, bilety zgodne z walidacją Droplabs, zwroty, obsługa spóźnionych płatności i jeden stan dostępności dla kanałów sprzedaży.
- Import i edycja rzeczywistych planów szkoły/operatora, wydarzenia cykliczne i wyjątki. Demo generuje reguły tygodniowe; nie ma edytora planu, importu CSV ani zmian pojedynczego dnia. Nagłą blokadę można pokazać stacją demo.
- Rzeczywiste zdjęcie wejścia i numer obsługi każdego obiektu. W demo jest opis i oznaczony schemat; nie podajemy fikcyjnych numerów kontaktowych.
- Protokoły kontroli stanu przed/po wizycie, zweryfikowane znane usterki oraz bezpieczny kanał składania wyjaśnień. Stacja pokazuje etapy procesu, ale nie jest pełnym narzędziem prowadzenia sprawy.
- Powiadomienia zewnętrzne, automatyczna zmiana terminu i rzeczywiste zwroty. Demo powiadamia wyłącznie stanem w aplikacji.
- Czytniki/bramki i sprzęt szafek. Żaden kod demo nie steruje rzeczywistym urządzeniem. NFC to przyszły etap. Zdjęcia, szafki i QR Droplabs wymagają własnych uzgodnień.

## Weryfikacja

```sh
npm test
npm run screens
```

`npm test` sprawdza reguły dostępności, równoczesne rezerwacje i skany, idempotencję, płatności, wygaśnięcie blokady, prywatność sesji, szafki, szkody, odwołania i trwałość SQLite.

`npm run screens` uruchamia własny, izolowany serwer z bazą w pamięci, testuje scenariusz na komputerze, iPhonie i Androidzie, **odczytuje wygenerowany QR przez jsQR**, używa drugiej sesji jako stacji i sprawdza zapis biletu offline. Zrzuty są w `test/e2e/out/`. Ustaw `CHROMIUM_PATH` na lokalny Chromium (domyślnie `/usr/bin/chromium`) lub zainstaluj przeglądarkę Playwright i wskaż jej ścieżkę. `BASE=https://… npm run screens` testuje istniejący serwer i **tworzy/odwołuje w nim dane demo**.

Cele 2 s dla skanu i 10 s dla obsługi wejścia wymagają pomiaru na docelowych telefonach i przy rzeczywistym personelu. Testy automatyczne nie potwierdzają osiągnięcia tych czasów.

## Pliki

- `server/catalog.js` — przykładowe obiekty i reguły kalendarza.
- `server/store.js` — trwała baza, transakcje i reguły procesu.
- `server/index.js` — API demo, ciasteczko sesji i zasoby aplikacji.
- `public/js/app.js` — ekrany mieszkańca; `desk.js` — pomocnicza stacja; `map.js` — MapLibre.
- `public/sw.js` — powłoka PWA offline (bez cache API).
- `test/` — testy reguł i scenariuszy przeglądarkowych.

Mapa: © OpenStreetMap, OpenFreeMap, OpenMapTiles (atrybucja pozostaje na mapie). Zdjęcia ilustracyjne: Unsplash, identyfikatory źródeł `1554068865-24cecd4e34b8`, `1530549387789-4c1017266635`, `1505666287802-931dc83948e9`, `1526232761682-d26e03ac148e`.

## Identyfikacja MOSiR Lublin

W aplikacji użyto oryginalnego logo SVG i ikon pobranych z [mosir.lublin.pl](https://mosir.lublin.pl/) oraz zieleni #94C11F, szarości #575756 i czerwieni #E30613 obecnych w materiałach tej strony. Logo występuje w menu komputera i nagłówku mobilnym; kolory obejmują przyciski, aktywną nawigację, bilet oraz mapę. Ikony przeglądarki i PWA pochodzą z tego samego źródła. Pochodzenie plików i szczegóły palety: [public/brand/README.md](public/brand/README.md).

## Zrzuty ekranu

Widok mieszkańca na komputerze:

![Odkrywanie obiektów na komputerze](docs/screenshots/odkrywaj-desktop.png)

| Telefon mieszkańca                                     | Bilet QR                                               |
| ------------------------------------------------------ | ------------------------------------------------------ |
| ![Widok mobilny](docs/screenshots/odkrywaj-mobile.png) | ![Bilet demonstracyjny](docs/screenshots/bilet-qr.png) |

Stacja prezentacji na drugim urządzeniu:

![Stacja demonstracyjna](docs/screenshots/stacja-demo.png)
