// Wszystkie obiekty, ceny, zasady i dyżury są przykładowymi danymi CodeCamp.
export const facilities = [
  {
    id: "basen",
    name: "Pływalnia przy SP 28",
    type: "Basen",
    district: "Czuby",
    address: "ul. Radości 13, Lublin",
    coords: [22.516, 51.23],
    image: "pool",
    price: 20,
    capacity: 12,
    maxPeople: 6,
    resource: "Miejsce na turze basenowej",
    host: "Szkoła Podstawowa nr 28 · dane demo",
    operator: "Operator pływalni · demo",
    staff: "Ratownik i obsługa",
    amenities: [
      "25 m · 6 torów",
      "Szatnie i prysznice",
      "Dostępność bez schodów",
    ],
    entrance:
      "Wejście boczne od strony boiska. W recepcji pokaż bilet i odbierz opaskę lub kluczyk. Telefon zostaw w szafce.",
    rules:
      "Obowiązuje czepek, strój kąpielowy i klapki. Dzieci do 13 lat z opiekunem. Tura trwa 50 minut, kolejne 10 minut to przerwa techniczna.",
  },
  {
    id: "hala",
    name: "Hala sportowa przy SP 50",
    type: "Hala sportowa",
    district: "Czuby",
    address: "ul. Roztocze 14, Lublin",
    coords: [22.503, 51.232],
    image: "hall",
    price: 80,
    capacity: 1,
    maxPeople: 20,
    resource: "Cała hala sportowa",
    host: "Szkoła Podstawowa nr 50 · dane demo",
    operator: "Operator hali · demo",
    staff: "Animator i obsługa",
    amenities: ["Koszykówka i siatkówka", "Szatnie", "Sprzęt sportowy"],
    entrance:
      "Wejście do części sportowej od parkingu. Zgłoś grupę animatorowi i odbierz kluczyk do szatni.",
    rules:
      "Obuwie na zmianę z jasną podeszwą. Organizator odpowiada za przekazanie zasad uczestnikom. Po grze przekaż halę obsłudze. Wizyta 50 minut + 10 minut przerwy.",
  },
  {
    id: "orlik",
    name: "Boisko Orlik przy SP 52",
    type: "Boisko",
    district: "Felin",
    address: "ul. Władysława Jagiełły 11, Lublin",
    coords: [22.632, 51.221],
    image: "field",
    price: 0,
    capacity: 1,
    maxPeople: 22,
    resource: "Całe boisko piłkarskie",
    host: "Szkoła Podstawowa nr 52 · dane demo",
    operator: "Operator boiska · demo",
    staff: "Animator",
    amenities: ["Sztuczna nawierzchnia", "Oświetlenie", "Bramki"],
    entrance:
      "Wejście przez furtkę przy boisku. Pokaż bilet animatorowi. Na tym obiekcie nie ma szafek.",
    rules:
      "Bez metalowych korków. Rezerwacja obejmuje całe boisko. Przed grą sprawdź stan nawierzchni; zastaną szkodę możesz zgłosić w aplikacji. Wizyta 50 minut + 10 minut przerwy.",
  },
  {
    id: "kort",
    name: "Kort przy SP 30",
    type: "Kort tenisowy",
    district: "Rury",
    address: "ul. Nałkowskich 110, Lublin",
    coords: [22.549, 51.214],
    image: "court",
    price: 40,
    capacity: 1,
    maxPeople: 4,
    resource: "Cały kort tenisowy",
    host: "Szkoła Podstawowa nr 30 · dane demo",
    operator: "Operator kortu · demo",
    staff: "Obsługa obiektu",
    amenities: ["Kort zewnętrzny", "Siatka", "Szatnia"],
    entrance:
      "Wejście od strony terenów sportowych. Bilet sprawdza pracownik przy furtce.",
    rules:
      "Własne rakiety i piłki. Gra w obuwiu sportowym. W razie deszczu operator może odwołać wizytę. Wizyta 50 minut + 10 minut przerwy.",
  },
];
export const dayKey = (date = new Date()) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Warsaw" }).format(date);
export function days() {
  const today = dayKey();
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + i);
    return d.toISOString().slice(0, 10);
  });
}
export function slotInfo(f, date, time) {
  if (!days().includes(date) || !/^\d{2}:00$/.test(time)) return null;
  const hour = Number(time.slice(0, 2));
  if (hour < 8 || hour > 21) return null;
  const weekend = [0, 6].includes(new Date(date + "T12:00:00Z").getUTCDay());
  // Warszawa: offset zależny od czasu letniego, niezależny od strefy serwera.
  const noon = new Date(date + "T12:00:00Z");
  const offset =
    new Intl.DateTimeFormat("en", {
      timeZone: "Europe/Warsaw",
      timeZoneName: "shortOffset",
    })
      .formatToParts(noon)
      .find((p) => p.type === "timeZoneName")
      .value.match(/GMT([+-]\d+)/)?.[1] || 0;
  const start = Date.parse(`${date}T${time}:00Z`) - Number(offset) * 3600000;
  let reason =
    !weekend && hour < 16
      ? "Zajęcia szkolne"
      : hour < 9 || hour >= 21
        ? "Poza godzinami operatora"
        : hour === 18
          ? "Przerwa techniczna"
          : f.id === "basen" && hour === 20
            ? "Brak dyżuru ratownika"
            : null;
  if (!reason && start <= Date.now()) reason = "Termin minął";
  return {
    time,
    end: `${String(hour).padStart(2, "0")}:50`,
    start,
    endAt: start + 50 * 60000,
    reason,
  };
}
