import {
  icon,
  esc,
  dateLabel,
  money,
  status,
  api,
  toast,
  safeLocal,
  typeIcon,
} from "./ui.js";
import { initMap, destroyMap } from "./map.js";
import { renderProfile, paintProfileButton, getProfile } from "./profile.js";
import { renderDesk, stopScanner } from "./desk.js";
const root = document.getElementById("content");
let catalog,
  reservations = [],
  current,
  renderId = 0,
  selectedTime = null,
  selectedDate,
  selectedType = "Wszystkie",
  query = "",
  heldRequest,
  offline = false;
let favorites = safeLocal("polekcjach.favorites", []);
const facility = (id) => catalog.facilities.find((f) => f.id === id);
const booking = (id) => reservations.find((r) => r.id === id);
const go = (path) => {
  if (location.hash === "#/" + path) route();
  else location.hash = "#/" + path;
};
const button = (label, action, css = "primary", extra = "") =>
  `<button class="btn ${css}" data-action="${action}" ${extra}>${label}</button>`;
const back = (label = "Wróć do obiektów", path = "odkrywaj") =>
  `<a href="#/${path}" class="breadcrumb">${icon("back")}${label}</a>`;
const empty = (title, text, glyph = "ticket") =>
  `<div class="empty-state">${icon(glyph)}<h2>${title}</h2><p>${text}</p><a class="btn primary" href="#/odkrywaj">Odkryj obiekty ${icon("arrow")}</a></div>`;
const stages = ["Zgłoszona", "Weryfikacja", "Wyjaśnienia", "Rozstrzygnięta"];
function dateField(id = "day", value = selectedDate) {
  return `<input id="${id}" type="date" min="${catalog.days[0]}" max="${catalog.days.at(-1)}" value="${esc(value)}" required>`;
}
function demoNote() {
  return '<p class="demo-disclaimer">DEMO CodeCamp · Obiekty, ceny, dyżury i zasady są przykładowe. Zdjęcia mają charakter ilustracyjny.</p>';
}
function pageTitle(title, subtitle = "") {
  return `<div class="page-intro"><div><div class="eyebrow">LUBLIN W RUCHU</div><h1>${title}</h1>${subtitle ? `<p class="muted" style="margin:9px 0 0">${subtitle}</p>` : ""}</div></div>`;
}
async function load() {
  catalog = await api("/catalog");
  selectedDate ||= catalog.days[0];
  localStorage.setItem("polekcjach.catalog", JSON.stringify(catalog));
  await refreshBookings();
}
async function refreshBookings() {
  reservations = await api("/reservations");
  localStorage.setItem("polekcjach.reservations", JSON.stringify(reservations));
  updateCount();
}
function updateCount() {
  const count = reservations.filter(
    (r) => r.status === "confirmed" && !r.used,
  ).length;
  document.getElementById("bookingCount").textContent = count;
  document.getElementById("bookingCount").hidden = !count;
}
function card(f) {
  const saved = favorites.includes(f.id);
  return `<article class="facility-card"><a class="card-photo" href="#/obiekt/${f.id}" aria-label="Sprawdź ${esc(f.name)}"><img src="/images/${f.image}.jpg" alt="${esc(f.type)} — zdjęcie ilustracyjne" loading="lazy"><span class="category">${icon(typeIcon(f))}${esc(f.type)}</span></a><button class="favorite ${saved ? "active" : ""}" data-action="favorite" data-id="${f.id}" aria-label="${saved ? "Usuń z ulubionych" : "Dodaj do ulubionych"}: ${esc(f.name)}" aria-pressed="${saved}">${icon("heart")}</button><div class="card-body"><div class="card-location">${icon("pin")}Lublin, ${esc(f.district)}</div><h3><a href="#/obiekt/${f.id}">${esc(f.name)}</a></h3><div class="card-amenities">${esc(f.amenities.slice(0, 2).join(" · "))}</div><div class="card-bottom"><div class="price">${f.price ? money(f.price) : "Bezpłatnie"} <small>${f.price ? (f.capacity > 1 ? "/ os." : "/ obiekt") : ""}</small></div><a class="btn" href="#/obiekt/${f.id}">Sprawdź terminy ${icon("arrow")}</a></div><div class="availability" data-card-slots="${f.id}">${icon("clock")} Sprawdzamy terminy…</div></div></article>`;
}
function matches(f) {
  return (
    (selectedType === "Wszystkie" || f.type === selectedType) &&
    `${f.name} ${f.address} ${f.district} ${f.type}`
      .toLocaleLowerCase("pl")
      .includes(query.toLocaleLowerCase("pl"))
  );
}
async function cardAvailability(stamp) {
  await Promise.all(
    catalog.facilities.map(async (f) => {
      try {
        const slots = await api(`/availability/${f.id}?date=${selectedDate}`);
        if (stamp !== renderId) return;
        document
          .querySelectorAll(`[data-card-slots="${f.id}"]`)
          .forEach((el) => {
            const open = slots.find((s) => !s.reason);
            el.innerHTML = open
              ? `<i class="available-dot"></i>${dateLabel(selectedDate)} · od ${open.time}`
              : `${icon("clock")} Brak terminów w wybranym dniu`;
          });
      } catch {
        document
          .querySelectorAll(`[data-card-slots="${f.id}"]`)
          .forEach((el) => (el.textContent = "Dostępność wymaga połączenia"));
      }
    }),
  );
}
function upcoming() {
  const r = reservations.find((r) => r.status === "confirmed" && !r.used);
  if (!r) return "";
  return `<div class="next-visit"><div><div class="eyebrow">TWOJA NAJBLIŻSZA WIZYTA</div><h3>${esc(facility(r.facility)?.name)}</h3><p>${dateLabel(r.date)} · ${r.time} · ${r.people} os.</p></div><a class="btn primary" href="#/bilet/${r.id}">${icon("scan")} Pokaż kod wejścia</a></div>`;
}
function filters() {
  return `<div class="filter-row"><div class="chips">${["Wszystkie", "Basen", "Hala sportowa", "Boisko", "Kort tenisowy"].map((t) => `<button class="chip ${selectedType === t ? "active" : ""}" data-action="filter" data-type="${t}" aria-pressed="${selectedType === t}">${icon(t === "Wszystkie" ? "grid" : typeIcon({ type: t }))}${t === "Basen" ? "Baseny" : t === "Hala sportowa" ? "Hale sportowe" : t === "Boisko" ? "Boiska" : t === "Kort tenisowy" ? "Korty" : t}</button>`).join("")}</div><span class="result-count">${catalog.facilities.filter(matches).length} obiekty w Twojej okolicy</span></div>`;
}
function searchForm() {
  return `<form class="search-bar" id="searchForm"><label class="search-input">${icon("search")}<input id="search" type="search" value="${esc(query)}" placeholder="Na jaki sport masz dziś ochotę?" aria-label="Szukaj obiektu, sportu lub dzielnicy"></label><label class="date-input">${icon("calendar")}${dateField("searchDate")}</label><button class="btn primary" type="submit">Szukaj obiektu ${icon("arrow")}</button></form>`;
}
function renderHome(fav = false) {
  const nick = getProfile()?.nick;
  const list = catalog.facilities.filter(
    (f) => matches(f) && (!fav || favorites.includes(f.id)),
  );
  root.innerHTML = fav
    ? `${pageTitle("Twoje ulubione miejsca", "Dobry sport zasługuje na powtórkę.")}${filters()}<div class="facility-grid">${list.map(card).join("")}</div>${!list.length ? empty("Tu czekają Twoje ulubione", "Zapisz obiekt serduszkiem, by łatwo do niego wrócić.", "heart") : ""}`
    : `<div class="page-intro"><div><div class="eyebrow">DOBRZE CIĘ WIDZIEĆ${nick ? ", " + esc(nick.toLocaleUpperCase("pl")) : ""}</div><h1>Rusz się po lekcjach <span>✳</span></h1></div><div class="today">${icon("calendar")}${new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "long", year: "numeric" }).format(new Date())}</div></div>${upcoming()}<section class="hero"><div class="hero-copy"><span class="mini-badge"><i class="available-dot"></i>SZKOLNE OBIEKTY. TWOJE MOŻLIWOŚCI.</span><h2>Twój czas.<br><em>Twoje boisko.</em></h2><p>Basen, hala czy mecz ze znajomymi?<br>Po lekcjach jest miejsce dla każdego.<br>Znajdź swój sport, tuż za rogiem.</p><a class="btn primary" href="#objects">Znajdź miejsce dla siebie ${icon("arrow")}</a></div><div class="hero-photo"><img src="/images/court.jpg" alt="Zewnętrzne korty sportowe — zdjęcie ilustracyjne"><div class="hero-sticker">MNIEJ<br>SCROLLOWANIA.<br>WIĘCEJ GRANIA.</div><div class="photo-label"><span>PO SZKOLE, PO SĄSIEDZKU</span><h3>Miasto pełne możliwości.</h3><p>Odkrywaj sportową stronę Lublina.</p></div></div></section>${searchForm()}<section id="objects"><div class="section-heading"><div><h2>Znajdź swój kawałek boiska</h2><p>Blisko Ciebie. Dostępne po lekcjach.</p></div><div class="view-switch"><a href="#/odkrywaj" class="active">${icon("grid")}Lista</a><a href="#/mapa">${icon("map")}Mapa</a></div></div>${filters()}${list.length ? `<div class="facility-grid">${list.map(card).join("")}</div>` : empty("Nie znaleźliśmy takiego obiektu", "Zmień nazwę, dzielnicę albo kategorię.", "search")}</section><section class="how-panel"><div class="how-step"><span class="step-icon">${icon("search")}</span><div><h3>1. Znajdź swoje miejsce</h3><p>Wybierz obiekt i wolny termin.<br>Resztę zostaw nam.</p></div></div><div class="how-step"><span class="step-icon">${icon("ticket")}</span><div><h3>2. Zarezerwuj i zapłać</h3><p>Kilka kliknięć i gotowe.<br>Bilet masz zawsze pod ręką.</p></div></div><div class="how-step"><span class="step-icon">${icon("scan")}</span><div><h3>3. Pokaż QR i ruszaj</h3><p>Telefon do szafki, Ty do gry.<br>Dobry czas zaczyna się tutaj.</p></div></div></section>${demoNote()}`;
  root.querySelector(".hero .btn")?.addEventListener("click", (e) => {
    e.preventDefault();
    document.getElementById("objects").scrollIntoView({ behavior: "smooth" });
  });
  document.getElementById("searchForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    query = document.getElementById("search").value.trim();
    selectedDate = document.getElementById("searchDate").value;
    renderHome();
    cardAvailability(renderId);
  });
  cardAvailability(renderId);
}
async function renderDetail(id) {
  const f = facility(id);
  if (!f) {
    root.innerHTML = empty(
      "Nie znaleziono obiektu",
      "Wróć do listy i wybierz obiekt.",
    );
    return;
  }
  root.innerHTML = `${back()}<div class="detail-cover"><img src="/images/${f.image}.jpg" alt="${esc(f.type)} — zdjęcie ilustracyjne"><span class="category">${icon(typeIcon(f))}${f.type}</span></div><div class="detail-grid"><div><div class="detail-title"><div class="eyebrow">${esc(f.district)} · LUBLIN</div><h1>${esc(f.name)}</h1><p class="muted">${icon("pin")} ${esc(f.address)}</p></div><div class="amenities">${f.amenities.map((a) => `<span>${icon("check")} ${esc(a)}</span>`).join("")}</div><div class="info-section"><h2>Twoja przestrzeń do ruchu</h2><p>Rezerwujesz: <b>${esc(f.resource)}</b>. ${f.capacity > 1 ? `Limit tury: ${f.capacity} osób. Cena za osobę.` : `Wyłączność dla Twojej grupy, do ${f.maxPeople} osób. Cena za cały obiekt.`}</p><p>Czas korzystania: 50 minut. Następne 10 minut jest przeznaczone na przygotowanie obiektu.</p></div><div class="info-section"><h2>Jak wejść na obiekt?</h2><div class="entry-diagram">${icon("pin")}<span>Furtka → wejście sportowe → obsługa</span>${icon("arrow")}</div><p>${esc(f.entrance)}</p><p class="hint">Schemat demo. Zdjęcie właściwego wejścia i rzeczywisty kontakt musi dostarczyć operator przed pilotażem.</p></div><div class="info-section" id="rules"><h2>Zasady korzystania</h2><p>${esc(f.rules)}</p><p>Anulowanie bez opłaty do 1 godziny przed wizytą. W przypadku odwołania przez obiekt: wybór nowego terminu lub zwrot (w demo symulowany). Grupa wchodzi razem, bilet jest jednorazowy.</p><p>Zgłoś zastaną szkodę lub problem. Brak zdjęcia nie oznacza potwierdzenia, że obiekt był bez usterek. Odpowiedzialność jest ustalana po wyjaśnieniu sprawy, bez automatycznych obciążeń.</p></div><div class="info-section"><h2>Kto opiekuje się obiektem?</h2><p>Gospodarz: ${esc(f.host)}<br>Operator: ${esc(f.operator)}<br>Personel: ${esc(f.staff)}</p><p>MOSiR nie jest automatycznie operatorem każdego obiektu szkolnego.</p></div><div class="info-section"><h2>Stan i zgłoszenia</h2><p>Stan w demo: brak potwierdzonego protokołu kontroli. Przed korzystaniem sprawdź obiekt; wiążący stan i znane usterki potwierdza obsługa.</p><a class="btn" href="#/zgloszenie/${f.id}">${icon("warning")} Zgłoś usterkę lub szkodę</a></div>${demoNote()}</div><aside class="booking-panel" id="reserve"><h2>Czas na Twój ruch</h2><p class="muted">${f.price ? `Od ${money(f.price)} ${f.capacity > 1 ? "za osobę" : "za cały obiekt"}` : "Rezerwacja bezpłatna · 0 zł"}</p><form id="reserveForm"><label class="field-label" for="bookingDate">Wybierz dzień</label>${dateField("bookingDate")}<label class="field-label">Dostępne godziny</label><div class="slots" id="slots">Sprawdzamy dostępność…</div><p class="hint">Wyszarzone godziny są niedostępne. Pokazujemy tylko ogólny powód, bez szczegółów planu szkoły.</p><label class="field-label" for="people">Liczba osób (maks. ${f.maxPeople})</label><input id="people" type="number" min="1" max="${f.maxPeople}" value="1" required><div class="summary-line total"><span>Razem</span><span id="total">${money(f.price)}</span></div><p class="hint">${esc(f.resource)} · 50 minut<br>Pełna cena, bez dodatkowych opłat.</p><label class="check-label"><input id="accept" type="checkbox" required><span>Akceptuję zasady korzystania, odpowiedzialności i anulowania opisane obok. ${f.capacity === 1 ? "Przekażę je uczestnikom grupy." : ""}</span></label><button class="btn primary block" type="submit" id="reserveBtn">${f.price ? "Rezerwuję i przechodzę dalej" : "Rezerwuję bezpłatnie"} ${icon("arrow")}</button><p class="hint">${f.price ? "Zablokujemy miejsce na 10 minut. Płatność testowa, bez pobierania pieniędzy." : "Rezerwacja zostanie od razu potwierdzona. Bez płatności."}</p><div id="reserveError" role="alert"></div></form></aside></div>`;
  const stamp = renderId;
  await paintSlots(f, stamp);
  document
    .getElementById("bookingDate")
    ?.addEventListener("change", async (e) => {
      selectedDate = e.target.value;
      selectedTime = null;
      await paintSlots(f, stamp);
    });
  document.getElementById("people")?.addEventListener("input", (e) => {
    document.getElementById("total").textContent = money(
      f.price * (f.capacity > 1 ? Number(e.target.value) : 1),
    );
  });
  document
    .getElementById("reserveForm")
    ?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const error = document.getElementById("reserveError");
      if (!selectedTime) {
        error.innerHTML =
          '<div class="notice warning">Wybierz dostępną godzinę.</div>';
        return;
      }
      const btn = document.getElementById("reserveBtn");
      btn.disabled = true;
      error.innerHTML = "";
      heldRequest ||= crypto.randomUUID();
      try {
        const r = await api("/reservations", {
          facility: f.id,
          date: selectedDate,
          time: selectedTime,
          people: Number(document.getElementById("people").value),
          requestKey: heldRequest,
        });
        heldRequest = null;
        await refreshBookings();
        go(`${r.status === "confirmed" ? "bilet" : "platnosc"}/${r.id}`);
      } catch (err) {
        error.innerHTML = `<div class="notice error">${esc(err.message)}</div>`;
        await paintSlots(f, stamp);
      } finally {
        btn.disabled = false;
      }
    });
}
async function paintSlots(f, stamp) {
  try {
    const slots = await api(`/availability/${f.id}?date=${selectedDate}`);
    if (stamp !== renderId) return;
    document.getElementById("slots").innerHTML = slots
      .map(
        (s) =>
          `<button type="button" class="slot ${selectedTime === s.time ? "selected" : ""}" data-action="slot" data-time="${s.time}" ${s.reason ? "disabled" : ""} title="${esc(s.reason || `${s.remaining} wolnych miejsc`)}" aria-pressed="${selectedTime === s.time}">${s.time}<small>${esc(s.reason || (f.capacity > 1 ? `${s.remaining} wolnych miejsc` : "Wolny termin"))}</small></button>`,
      )
      .join("");
  } catch (e) {
    if (stamp === renderId)
      document.getElementById("slots").innerHTML =
        `<p class="hint">${esc(e.message)}</p>`;
  }
}
function renderBookings() {
  root.innerHTML = `${pageTitle("Twoje rezerwacje", "Wszystkie sportowe plany w jednym miejscu.")}<div class="booking-list">${
    reservations.length
      ? reservations
          .map((r) => {
            const f = facility(r.facility);
            return `<article class="booking-row"><img src="/images/${f.image}.jpg" alt=""><div>${status(r)}<h3>${esc(f.name)}</h3><p>${dateLabel(r.date)} · ${r.time}–${r.time.slice(0, 2)}:50 · ${r.people} os.</p><p>${money(r.amount)} · ${esc(f.resource)}</p>${r.status === "cancelled_by_operator" ? "<p>Obiekt odwołał wizytę. Sprawdź dalsze kroki.</p>" : ""}</div><a class="btn ${r.status === "confirmed" ? "primary" : ""}" href="#/${["held", "pending", "failed"].includes(r.status) ? "platnosc" : "bilet"}/${r.id}">${r.status === "confirmed" ? "Pokaż kod wejścia" : ["held", "pending", "failed"].includes(r.status) ? "Wróć do płatności" : "Szczegóły"} ${icon("arrow")}</a></article>`;
          })
          .join("")
      : empty(
          "Pierwszy ruch należy do Ciebie",
          "Zarezerwuj wizytę, a Twój bilet pojawi się tutaj.",
        )
  }</div><div class="inline-actions"><a class="btn" href="#/zgloszenia">${icon("warning")} Moje zgłoszenia</a></div><p class="hint">Rezerwacje rozpoznajemy po bezpiecznym identyfikatorze tej przeglądarki. To profil demo, bez logowania. Nie używaj prawdziwych danych osobowych.</p>`;
}
function renderPayment(id) {
  const r = booking(id);
  if (!r)
    return (root.innerHTML = empty(
      "Nie znaleziono rezerwacji",
      "Otwórz ją w tej samej przeglądarce, w której została utworzona.",
    ));
  if (r.status === "confirmed") return go("bilet/" + id);
  const f = facility(r.facility),
    live = ["held", "pending", "failed"].includes(r.status);
  root.innerHTML = `<div class="narrow">${back("Moje rezerwacje", "rezerwacje")}${pageTitle("Jeszcze chwila i gramy.")}<div class="panel"><div class="eyebrow">KROK 2 Z 3 · PŁATNOŚĆ DEMO</div><h2>Podsumowanie rezerwacji</h2>${status(r)}<div class="summary-line"><span>Obiekt</span><b>${esc(f.name)}</b></div><div class="summary-line"><span>Termin</span><b>${dateLabel(r.date)} · ${r.time}–${r.time.slice(0, 2)}:50</b></div><div class="summary-line"><span>Rezerwujesz</span><span>${esc(f.resource)} · ${r.people} os.</span></div><div class="summary-line total"><span>Do zapłaty</span><span>${money(r.amount)}</span></div>${live ? `<div class="notice">${icon("clock")} Miejsce czeka jeszcze <b id="countdown" data-expires="${r.expires}"></b>. Rezerwację możesz odzyskać w „Moich rezerwacjach”.</div>` : '<div class="notice error">Blokada wygasła lub wizyta została odwołana. Przed kolejną rezerwacją ponownie sprawdź dostępność.</div>'}<div class="notice warning"><b>Symulacja zakupu przez Droplabs</b><br>Nie ma połączenia z Droplabs. Nie pobieramy pieniędzy ani danych karty. Poniższe przyciski symulują rozpoczęcie zakupu i odpowiedź systemu płatniczego.</div>${r.status === "pending" ? `<h3>Potwierdzamy płatność</h3><p class="muted">Możesz zamknąć ekran i wrócić później. Sam powrót z formularza nie aktywuje biletu.</p>${button("Symuluj potwierdzenie płatności", "payment", "primary block", `data-id="${id}" data-pay="confirm"`)}<div class="inline-actions">${button("Symuluj nieudaną płatność", "payment", "", `data-id="${id}" data-pay="fail"`)}<a class="btn" href="#/rezerwacje">Wrócę później</a></div>` : live ? `${r.status === "failed" ? '<div class="notice error">Płatność nieudana. Możesz ponowić próbę w ramach tej samej rezerwacji, dopóki trwa blokada.</div>' : ""}${button(r.status === "failed" ? "Ponów płatność demo" : "Przejdź do płatności demo", "payment", "primary block", `data-id="${id}" data-pay="start"`)}` : `<a class="btn primary" href="#/obiekt/${f.id}">Sprawdź nowy termin</a>`}<div class="inline-actions">${live ? button("Anuluj rezerwację", "cancel", "", `data-id="${id}"`) : ""}</div><p class="hint">Anulowanie do 1 godziny przed wizytą. W demo ewentualny zwrot jest symulowany. Docelowo płatny bilet musi być potwierdzony przez uzgodnioną integrację serwerową Droplabs.</p></div></div>`;
  tick();
}
async function renderTicket(id) {
  const r = booking(id);
  if (!r)
    return (root.innerHTML = empty(
      "Nie znaleziono biletu",
      "Bilet jest dostępny w przeglądarce użytej do rezerwacji.",
    ));
  const f = facility(r.facility);
  const active = r.status === "confirmed";
  let cached = safeLocal("polekcjach.ticket." + r.id, null);
  root.innerHTML = `<div class="narrow">${back("Moje rezerwacje", "rezerwacje")}${offline ? '<div class="notice warning">Tryb offline: pokazujemy wcześniej pobrany bilet. Aktualny status i wejście potwierdza obsługa. Status może się zmienić.</div>' : ""}<div class="ticket-card"><div class="ticket-head"><div><div class="eyebrow">TWÓJ BILET · DEMO</div><h2>${esc(f.name)}</h2></div>${icon("ticket")}</div>${active ? `<div class="ticket-qr">${status(r)}<img id="ticketQR" src="${cached?.qr || `/api/reservations/${id}/qr`}" alt="Kod QR biletu demonstracyjnego"><p>PL-${id.slice(0, 8).toUpperCase()}</p><span class="hint">${r.used ? "Bilet już wykorzystany. Grupa nie może wejść ponownie." : "Pokaż kod obsłudze · grupa wchodzi razem"}</span><div class="inline-actions" style="justify-content:center"><button class="btn" data-action="save-ticket" data-id="${id}">Zapisz bilet offline</button></div></div>` : `<div class="ticket-qr">${status(r)}<p>Ten bilet nie uprawnia do wejścia.</p></div>`}<div class="ticket-info"><div class="summary-line"><span>Termin</span><b>${dateLabel(r.date)} · ${r.time}–${r.time.slice(0, 2)}:50</b></div><div class="summary-line"><span>Uczestnicy</span><b>${r.people} os. · ${money(r.amount)}</b></div><div class="summary-line"><span>Zakres</span><span>${esc(f.resource)}</span></div>${r.locker ? `<div class="notice">${icon("lock")} ${r.locker === "returned" ? "Opaska zwrócona, szafka zwolniona." : `Opaska / szafka nr <b>${esc(r.locker)}</b> · wydana (symulacja). Po wizycie zwróć ją obsłudze.`}</div>` : ""}${r.status === "cancelled_by_operator" ? `<div class="notice error"><b>Obiekt odwołał Twoją wizytę.</b><br>Wejście jest wstrzymane. ${esc(r.refund)}. Sprawdź nowy termin lub skontaktuj się z operatorem, aby ustalić zmianę wizyty. Powiadomienie w tym ekranie jest częścią demo.</div><a class="btn primary block" href="#/obiekt/${f.id}">Sprawdź dostępność</a>` : r.refund ? `<div class="notice">${esc(r.refund)}</div>` : ""}<h3 style="margin-top:24px">Tędy do sportu</h3><div class="entry-diagram">${icon("pin")}<span>Wejście sportowe → recepcja</span>${icon("arrow")}</div><p class="muted">${esc(f.entrance)}</p><p class="hint">Schemat demonstracyjny. Zdjęcie właściwego wejścia będzie dodane po potwierdzeniu przez operatora.</p>${f.id === "basen" ? '<div class="notice">Po potwierdzeniu biletu odbierz fizyczną opaskę lub kluczyk. Telefon możesz zostawić w szafce. Koniec wizyty nie otwiera szafki — jej zwolnienie potwierdza obsługa po zwrocie opaski.</div>' : ""}<a class="btn block" href="#/zgloszenie/${f.id}">${icon("warning")} Zgłoś usterkę lub szkodę</a><a class="btn block" href="#/pomoc">${icon("phone")} Kontakt i pomoc przy wejściu</a>${active && !r.used ? button("Anuluj rezerwację", "cancel", "danger block", `data-id="${id}"`) : ""}<p class="hint">QR demo nie jest biletem Droplabs i nie otwiera prawdziwych bramek. Wejście jednorazowe dla całej grupy, od 15 minut przed wizytą do jej końca. Powrót na obiekt wymaga kontaktu z obsługą.</p></div></div>${demoNote()}</div>`;
  if (active && !offline) {
    try {
      const qr = await fetch(`/api/reservations/${id}/qr`).then((r) =>
        r.ok ? r.text() : Promise.reject(),
      );
      const data = "data:image/svg+xml;base64," + btoa(qr);
      localStorage.setItem(
        "polekcjach.ticket." + id,
        JSON.stringify({ qr: data }),
      );
    } catch {
      /* wcześniej zapisany bilet może być dostępny */
    }
  }
}
function tick() {
  const el = document.getElementById("countdown");
  if (!el) return;
  const left = Math.max(0, Number(el.dataset.expires) - Date.now());
  el.textContent = `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, "0")}`;
  if (
    !left &&
    ["held", "pending", "failed"].includes(booking(current?.[1])?.status)
  )
    refreshBookings()
      .then(() => renderPayment(current[1]))
      .catch(() => {});
}
async function renderReport(id) {
  const f = facility(id) || catalog.facilities[0];
  root.innerHTML = `<div class="narrow">${back("Moje zgłoszenia", "zgloszenia")}${pageTitle("Pomóż zadbać o obiekt", "Zgłoś zastaną usterkę, szkodę lub problem podczas wizyty.")}<form class="panel" id="reportForm"><label class="field-label" for="reportFacility">Obiekt</label><select id="reportFacility">${catalog.facilities.map((o) => `<option value="${o.id}" ${o.id === f.id ? "selected" : ""}>${esc(o.name)}</option>`).join("")}</select><label class="field-label" for="place">Gdzie jest problem?</label><input id="place" type="text" placeholder="np. szatnia, szafka nr 12" minlength="2" maxlength="100" required><label class="field-label" for="description">Co się stało?</label><textarea id="description" placeholder="Opisz, co zauważyłeś i kiedy…" minlength="10" maxlength="2000" required></textarea><label class="field-label" for="damagePhoto">Zdjęcie (opcjonalne)</label><input id="damagePhoto" type="file" accept="image/*"><img class="photo-preview" id="photoPreview" alt="Podgląd zdjęcia usterki" hidden><p class="hint">Fotografuj wyłącznie usterkę. Nie pokazuj osób przebierających się, dokumentów ani zawartości cudzych szafek. Zdjęcie pomniejszymy i usuniemy metadane lokalizacji.</p><label class="check-label"><input type="checkbox" id="urgent"><span>To zagrożenie wymagające pilnej reakcji</span></label><div class="notice warning" id="urgentNotice" hidden><b>Ostrzeż osoby w pobliżu i powiadom obsługę na miejscu.</b><br>W bezpośrednim zagrożeniu zdrowia lub życia dzwoń pod 112. Formularz nie zastępuje natychmiastowego zgłoszenia. Kontakt operatora nie jest skonfigurowany w demo.</div><p class="hint">Zgłoszenie trafia do demonstracyjnej stacji obsługi. Nie przesądza winy ani odpowiedzialności i nie powoduje pobrania opłat.</p><button class="btn primary block" type="submit">Wyślij zgłoszenie ${icon("arrow")}</button><div id="reportError" role="alert"></div></form></div>`;
  let photo = null;
  document.getElementById("urgent").onchange = (e) =>
    (document.getElementById("urgentNotice").hidden = !e.target.checked);
  document.getElementById("damagePhoto").onchange = async (e) => {
    try {
      const file = e.target.files[0];
      if (!file) {
        photo = null;
        return;
      }
      if (!file.type.startsWith("image/") || file.size > 15000000)
        throw new Error("Wybierz zdjęcie do 15 MB.");
      const bitmap = await createImageBitmap(file);
      const ratio = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height));
      const c = document.createElement("canvas");
      c.width = Math.round(bitmap.width * ratio);
      c.height = Math.round(bitmap.height * ratio);
      c.getContext("2d").drawImage(bitmap, 0, 0, c.width, c.height);
      bitmap.close();
      photo = c.toDataURL("image/jpeg", 0.65);
      if (photo.length >= 700000)
        throw new Error("Zdjęcie jest za duże. Wybierz mniejsze.");
      const preview = document.getElementById("photoPreview");
      preview.src = photo;
      preview.hidden = false;
    } catch (err) {
      photo = null;
      e.target.value = "";
      document.getElementById("photoPreview").hidden = true;
      toast(err.message);
    }
  };
  document.getElementById("reportForm").onsubmit = async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
      await api("/reports", {
        facility: document.getElementById("reportFacility").value,
        place: document.getElementById("place").value,
        description: document.getElementById("description").value,
        urgent: document.getElementById("urgent").checked,
        photo,
      });
      toast("Zgłoszenie przekazane do obsługi demo.");
      go("zgloszenia");
    } catch (err) {
      document.getElementById("reportError").innerHTML =
        `<div class="notice error">${esc(err.message)}</div>`;
    } finally {
      btn.disabled = false;
    }
  };
}
async function renderReports() {
  const stamp = renderId;
  const reports = await api("/reports");
  if (stamp !== renderId) return;
  root.innerHTML = `${back("Moje rezerwacje", "rezerwacje")}${pageTitle("Moje zgłoszenia")}<div class="booking-list">${reports.length ? reports.map((r) => `<article class="panel"><div class="eyebrow">SPRAWA ${r.id.slice(0, 8).toUpperCase()} · ${new Date(r.created).toLocaleDateString("pl-PL")}</div><h3>${esc(facility(r.facility).name)} · ${esc(r.place)}</h3><div class="report-status">${stages.map((s) => `<span class="${s === r.status ? "current" : ""}">${s}</span>`).join("")}</div><p class="muted">${esc(r.description)}</p>${r.photo ? `<img class="photo-preview" src="${r.photo}" alt="Zdjęcie zgłoszonej usterki">` : ""}<p class="hint">Operator analizuje dokumentację i umożliwia złożenie wyjaśnień. Zgłoszenie nie oznacza automatycznego obciążenia użytkownika.</p></article>`).join("") : empty("Brak zgłoszeń", "Jeśli zauważysz problem, zgłoś go z ekranu obiektu lub biletu.", "check")}</div>`;
}
function renderHelp() {
  root.innerHTML = `${pageTitle("Dobry sport zaczyna się od jasnych zasad.")}<div class="help-grid"><article class="panel"><h2>1. Znajdź i zarezerwuj</h2><p>Wybierz obiekt, termin i liczbę osób. Harmonogram łączy dostępność szkoły i operatora, dyżury oraz przerwy. Zajęć szkolnych ani terminów bez obsługi nie można rezerwować.</p><p>Blokada miejsca trwa 10 minut. Basen rezerwujesz na osobę, halę, kort i boisko — w całości dla grupy.</p></article><article class="panel"><h2>2. Zapłać i odbierz bilet</h2><p>Płatności są symulacją. W docelowym rozwiązaniu zamówienie i potwierdzenie płatności będą obsługiwane przez uzgodnioną integrację Droplabs. Powrót z płatności nie oznacza potwierdzenia zakupu.</p><p>Bezpłatne wizyty potwierdzamy bez pobierania pieniędzy.</p></article><article class="panel"><h2>3. QR, opaska i sport</h2><p>Otwórz bilet jednym przyciskiem, pokaż obsłudze i wejdź z całą grupą. QR jest jednorazowy. Na basenie odbierz fizyczną opaskę lub kluczyk, potem schowaj telefon do szafki.</p><p>Po wizycie zwróć opaskę. Szafka pozostaje zajęta do potwierdzonego zwrotu. Awaryjne otwarcie lub zgubioną opaskę zgłoś pracownikowi.</p></article><article class="panel"><h2>Kontakt i sytuacje awaryjne</h2><p>Problem z wejściem, QR lub szafką? Zgłoś się do obsługi przy wejściu sportowym. W demo nie podajemy fikcyjnego numeru operatora — właściwy kontakt i zdjęcia wejścia muszą zostać uzupełnione przed pilotażem.</p><p>W razie zagrożenia powiadom obsługę natychmiast. W nagłym zagrożeniu życia lub zdrowia dzwoń pod <a class="text-link" href="tel:112">112</a>.</p></article><article class="panel"><h2>Anulowanie i odwołanie</h2><p>Przykładowa zasada demo: anulujesz do godziny przed wizytą. Jeśli obiekt odwoła rezerwację, zobaczysz status w aplikacji, informację o zmianie terminu lub symulowanym zwrocie.</p><p>Zwroty i powiadomienia zewnętrzne wymagają integracji. Aplikacja nie wysyła SMS ani e-maili.</p></article><article class="panel"><h2>Usterki i odpowiedzialność</h2><p>Możesz zgłosić problem przed wizytą lub w jej trakcie, z opcjonalnym zdjęciem. Zgłoszenie przechodzi przez weryfikację, wyjaśnienia i rozstrzygnięcie. Operator może wyłączyć zasób.</p><p>Ostatni rezerwujący nie jest automatycznie uznawany za sprawcę. Nie pobieramy kaucji ani opłat za szkody w demo.</p></article><article class="panel full"><h2>Uczciwe demo</h2><p>To aplikacja mieszkańca na CodeCamp. Ceny, obiekty i dyżury to przykłady, a ilustracje nie dokumentują konkretnych szkół. QR działa wyłącznie w tym systemie demonstracyjnym. Nie sterujemy rzeczywistymi drzwiami, zamkami ani bramkami.</p><p>Rezerwacje i zgłoszenia są zapisane na serwerze demo i dostępne w publicznej stacji demonstracyjnej. Nie wpisuj danych wrażliwych. Produkcja wymaga prawdziwego uwierzytelniania, ról, integracji Droplabs i uzgodnień z gospodarzami oraz operatorami. Wcześniej pobrany bilet można pokazać offline; weryfikacja offline wymaga obsługi pracownika i osobnej procedury.</p><a class="btn" href="#/demo">Otwórz stację demonstracyjną ${icon("arrow")}</a></article></div>`;
}
async function renderMap() {
  const list = catalog.facilities.filter(matches);
  root.innerHTML = `${pageTitle("Sport bliżej, niż myślisz.", "Wybierz pinezkę i sprawdź terminy obiektu.")}${searchForm()}${filters()}<div class="map-layout"><div class="map-area"><div id="map" class="map" role="region" aria-label="Mapa obiektów sportowych w Lublinie"></div><button class="map-fab" id="locateBtn" aria-label="Pokaż moją okolicę">${icon("pin")}</button></div><div class="map-side">${list.map(card).join("") || '<p class="muted">Brak obiektów pasujących do filtrów.</p>'}</div></div>${demoNote()}`;
  initMap(
    document.getElementById("map"),
    document.getElementById("locateBtn"),
    list,
  );
  document.getElementById("searchForm").onsubmit = (e) => {
    e.preventDefault();
    query = document.getElementById("search").value.trim();
    selectedDate = document.getElementById("searchDate").value;
    destroyMap();
    renderMap();
  };
  cardAvailability(renderId);
}
async function route() {
  renderId++;
  const stamp = renderId;
  stopScanner();
  root.onclick = null;
  destroyMap();
  selectedTime = null;
  heldRequest = null;
  current = (location.hash.replace(/^#\//, "") || "odkrywaj").split("/");
  window.scrollTo(0, 0);
  const [view, id] = current;
  document.querySelectorAll("[data-nav]").forEach((a) => {
    if (a.dataset.nav === view) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  if (!catalog) {
    root.innerHTML = '<div class="loading">Ładujemy sportowe możliwości…</div>';
    try {
      await load();
    } catch (e) {
      catalog = safeLocal("polekcjach.catalog", null);
      reservations = safeLocal("polekcjach.reservations", []);
      offline = true;
      if (!catalog) {
        root.innerHTML = `${empty("Nie możemy połączyć się z serwerem", "Sprawdź połączenie z internetem i odśwież stronę.", "warning")}`;
        return;
      }
    }
  } else if (["bilet", "rezerwacje", "platnosc"].includes(view)) {
    try {
      await refreshBookings();
      offline = false;
    } catch {
      offline = true;
    }
  }
  if (stamp !== renderId) return;
  try {
    switch (view) {
      case "obiekt":
        await renderDetail(id);
        break;
      case "rezerwacje":
        renderBookings();
        break;
      case "bilet":
        await renderTicket(id);
        break;
      case "platnosc":
        renderPayment(id);
        break;
      case "mapa":
        await renderMap();
        break;
      case "ulubione":
        renderHome(true);
        break;
      case "profile":
        renderProfile(root);
        break;
      case "zgloszenie":
        await renderReport(id);
        break;
      case "zgloszenia":
        await renderReports();
        break;
      case "pomoc":
        renderHelp();
        break;
      case "demo":
        await renderDesk(root, catalog);
        break;
      default:
        renderHome();
    }
  } catch (e) {
    root.innerHTML = `<div class="notice error">${esc(e.message)}</div><a class="btn" href="#/odkrywaj">Wróć do obiektów</a>`;
  }
}
root.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const id = el.dataset.id;
  try {
    switch (el.dataset.action) {
      case "filter":
        selectedType = el.dataset.type;
        if (current[0] === "mapa") {
          destroyMap();
          renderMap();
        } else renderHome(current[0] === "ulubione");
        break;
      case "favorite":
        favorites = favorites.includes(id)
          ? favorites.filter((x) => x !== id)
          : [...favorites, id];
        localStorage.setItem("polekcjach.favorites", JSON.stringify(favorites));
        if (current[0] === "ulubione") renderHome(true);
        else {
          el.classList.toggle("active", favorites.includes(id));
          el.setAttribute("aria-pressed", favorites.includes(id));
          el.setAttribute(
            "aria-label",
            `${favorites.includes(id) ? "Usuń z ulubionych" : "Dodaj do ulubionych"}: ${facility(id).name}`,
          );
        }
        break;
      case "slot":
        selectedTime = el.dataset.time;
        heldRequest = null;
        root.querySelectorAll(".slot").forEach((b) => {
          b.classList.toggle("selected", b === el);
          b.setAttribute("aria-pressed", b === el);
        });
        break;
      case "payment":
        el.disabled = true;
        await api(`/reservations/${id}/payment`, { action: el.dataset.pay });
        await refreshBookings();
        renderPayment(id);
        break;
      case "cancel":
        if (
          !confirm(
            "Anulować rezerwację? Obowiązują zasady widoczne w podsumowaniu.",
          )
        )
          return;
        el.disabled = true;
        await api(`/reservations/${id}/cancel`, {});
        await refreshBookings();
        toast("Rezerwacja anulowana.");
        go("bilet/" + id);
        break;
      case "save-ticket":
        if (!safeLocal("polekcjach.ticket." + id, null))
          throw new Error(
            "Najpierw pobierz bilet przy połączeniu z internetem.",
          );
        toast(
          "Bilet zapisany na tym urządzeniu. Otworzysz go z Moich rezerwacji także offline.",
        );
        break;
    }
  } catch (err) {
    toast(err.message);
    el.disabled = false;
  }
});
window.addEventListener("hashchange", route);
window.addEventListener("x:profile", paintProfileButton);
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
paintProfileButton();
setInterval(tick, 1000);
setInterval(async () => {
  if (!["rezerwacje", "bilet"].includes(current?.[0])) return;
  try {
    const before = JSON.stringify(reservations);
    await refreshBookings();
    offline = false;
    if (before !== JSON.stringify(reservations)) {
      if (current[0] === "rezerwacje") renderBookings();
      else renderTicket(current[1]);
    }
  } catch {
    offline = true;
  }
}, 4000);
route();
if ("serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js").catch(() => {});
