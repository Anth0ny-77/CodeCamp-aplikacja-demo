import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server/index.js";
import { createStore } from "../server/store.js";
let server, base, app, catalog;
before(async () => {
  app = createApp();
  await new Promise((r) => {
    server = app.listen(0, "127.0.0.1", r);
  });
  base = `http://127.0.0.1:${server.address().port}`;
  catalog = await (await fetch(base + "/api/catalog")).json();
});
after(() => {
  server?.close();
  server?.closeAllConnections();
  app.locals.store.db.close();
});
beforeEach(() =>
  app.locals.store.db.exec(
    "DELETE FROM reservations; DELETE FROM reports; DELETE FROM blocks; DELETE FROM events;",
  ),
);
const nextDay = () => catalog.days[1];
async function client() {
  const r = await fetch(base + "/api/catalog");
  const cookie = r.headers.get("set-cookie").split(";")[0];
  return async (url, body, method) => {
    const response = await fetch(base + "/api" + url, {
      method: method || (body ? "POST" : "GET"),
      headers: {
        cookie,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: response.status, data: await response.json() };
  };
}
const hold = (c, overrides = {}) =>
  c("/reservations", {
    facility: "basen",
    date: nextDay(),
    time: "16:00",
    people: 1,
    requestKey: crypto.randomUUID(),
    ...overrides,
  });
async function paid(c, overrides = {}) {
  const r = (await hold(c, overrides)).data;
  await c(`/reservations/${r.id}/payment`, { action: "start" });
  return (await c(`/reservations/${r.id}/payment`, { action: "confirm" })).data;
}
test("strona, manifest, zasoby i nagłówki bezpieczeństwa", async () => {
  const r = await fetch(base + "/");
  assert.equal(r.status, 200);
  assert.match(await r.text(), /Po lekcjach/);
  assert.match(r.headers.get("content-security-policy"), /script-src 'self'/);
  assert.equal(r.headers.get("x-frame-options"), "DENY");
  assert.equal(r.headers.get("x-powered-by"), null);
  const m = await (await fetch(base + "/manifest.webmanifest")).json();
  assert.equal(m.short_name, "Po lekcjach");
  for (const i of m.icons)
    assert.equal((await fetch(base + i.src)).status, 200);
  assert.equal((await fetch(base + "/vendor/jsqr.js")).status, 200);
  assert.equal(
    (await fetch(base + "/vendor/maplibre/maplibre-gl-csp.js")).status,
    200,
  );
  assert.deepEqual(await (await fetch(base + "/healthz")).json(), { ok: true });
  assert.equal((await fetch(base + "/api/unknown")).status, 404);
});
test("zajęcia szkoły, zamknięcie operatora, przerwy i brak ratownika blokują rezerwacje", async () => {
  const c = await client();
  const weekday = catalog.days
    .slice(1)
    .find((d) => ![0, 6].includes(new Date(d + "T12:00Z").getUTCDay()));
  for (const [time, reason] of [
    ["10:00", "Zajęcia szkolne"],
    ["21:00", "Poza godzinami operatora"],
    ["18:00", "Przerwa techniczna"],
    ["20:00", "Brak dyżuru ratownika"],
  ]) {
    const r = await hold(c, { date: weekday, time });
    assert.equal(r.status, 409);
    assert.match(r.data.error, new RegExp(reason));
  }
  const slots = (await c("/availability/basen?date=" + weekday)).data;
  assert.ok(slots.every((s) => !("students" in s) && !("class" in s)));
});
test("równoczesne żądania nie przekraczają limitu tury; idempotencja i zasób wyłączny", async () => {
  const clients = await Promise.all(Array.from({ length: 15 }, () => client()));
  const results = await Promise.all(clients.map((c) => hold(c)));
  assert.equal(results.filter((r) => r.status === 201).length, 12);
  assert.equal(results.filter((r) => r.status === 409).length, 3);
  const c = clients[0];
  const body = {
    facility: "hala",
    date: nextDay(),
    time: "16:00",
    people: 20,
    requestKey: crypto.randomUUID(),
  };
  const a = await c("/reservations", body),
    b = await c("/reservations", body);
  assert.equal(a.data.id, b.data.id);
  assert.equal(a.data.amount, 80);
  assert.equal((await hold(clients[1], { facility: "hala" })).status, 409);
});
test("dopiero potwierdzenie płatności wystawia QR; ponowienie nie tworzy drugiej rezerwacji", async () => {
  const c = await client();
  const r = (await hold(c, { people: 2 })).data;
  assert.equal(r.amount, 40);
  assert.equal(r.token, null);
  assert.equal(
    (await c(`/reservations/${r.id}/payment`, { action: "confirm" })).status,
    409,
  );
  await c(`/reservations/${r.id}/payment`, { action: "start" });
  assert.equal((await c("/reservations")).data[0].status, "pending");
  await c(`/reservations/${r.id}/payment`, { action: "fail" });
  await c(`/reservations/${r.id}/payment`, { action: "start" });
  const confirmed = (
    await c(`/reservations/${r.id}/payment`, { action: "confirm" })
  ).data;
  assert.ok(confirmed.token);
  assert.equal((await c("/reservations")).data.length, 1);
  assert.equal(
    (await c(`/reservations/${r.id}/payment`, { action: "confirm" })).data
      .token,
    confirmed.token,
  );
});
test("wygasła blokada zwalnia miejsca i nie przyjmuje spóźnionej płatności", async () => {
  const c = await client(),
    r = (await hold(c)).data;
  app.locals.store.db
    .prepare("UPDATE reservations SET expires=? WHERE id=?")
    .run(Date.now() - 1, r.id);
  assert.equal(
    (await c(`/reservations/${r.id}/payment`, { action: "start" })).status,
    409,
  );
  assert.equal((await c("/reservations")).data[0].status, "expired");
  assert.equal(
    (await c("/availability/basen?date=" + nextDay())).data.find(
      (s) => s.time === "16:00",
    ).remaining,
    12,
  );
});
test("bezpłatna rezerwacja potwierdzana od razu; błędna liczba osób odrzucana", async () => {
  const c = await client();
  const r = (await hold(c, { facility: "orlik", people: 12 })).data;
  assert.equal(r.status, "confirmed");
  assert.equal(r.amount, 0);
  assert.ok(r.token);
  assert.equal((await hold(c, { people: 0 })).status, 400);
  assert.equal((await hold(c, { people: 1.5 })).status, 400);
  assert.equal((await hold(c, { people: 100 })).status, 400);
});
test("QR sprawdza obiekt, termin i wykorzystanie; równoczesne skany są jednorazowe", async () => {
  const c = await client(),
    r = await paid(c);
  assert.equal(
    (
      await c("/demo/scan", {
        token: r.token,
        facility: "hala",
        simulateTime: true,
      })
    ).status,
    409,
  );
  assert.equal(
    (await c("/demo/scan", { token: r.token, facility: "basen" })).status,
    409,
  );
  const scans = await Promise.all(
    [1, 2].map(() =>
      c("/demo/scan", {
        token: r.token,
        facility: "basen",
        simulateTime: true,
      }),
    ),
  );
  assert.equal(scans.filter((s) => s.status === 200).length, 1);
  assert.equal(scans.filter((s) => s.status === 409).length, 1);
  assert.equal((await c("/reservations")).data[0].used, 1);
});
test("szafka pozostaje zajęta po końcu rezerwacji i zwalnia się po zwrocie", async () => {
  const c = await client(),
    r = await paid(c);
  assert.equal(
    (await c("/demo/locker/" + r.id, { action: "issue" })).status,
    409,
  );
  await c("/demo/scan", {
    token: r.token,
    facility: "basen",
    simulateTime: true,
  });
  const issued = (await c("/demo/locker/" + r.id, { action: "issue" })).data;
  assert.ok(issued.locker);
  assert.equal(
    (await c("/demo/locker/" + r.id, { action: "issue" })).status,
    409,
  );
  app.locals.store.db
    .prepare("UPDATE reservations SET expires=0 WHERE id=?")
    .run(r.id);
  assert.equal((await c("/reservations")).data[0].locker, issued.locker);
  assert.equal(
    (await c("/demo/locker/" + r.id, { action: "return" })).data.locker,
    "returned",
  );
});
test("szkoda, rozpatrzenie, blokada zasobu i jawne odwołanie istniejącej wizyty", async () => {
  const c = await client(),
    r = await paid(c);
  const report = await c("/reports", {
    facility: "basen",
    place: "Szatnia",
    description: "Zastana usterka drzwi do szatni.",
    urgent: true,
  });
  assert.equal(report.status, 201);
  assert.equal((await c("/demo/desk")).data.reports[0].id, report.data.id);
  for (const status of ["Weryfikacja", "Wyjaśnienia", "Rozstrzygnięta"])
    assert.equal(
      (await c("/demo/reports/" + report.data.id, { status })).status,
      200,
    );
  assert.equal(
    (await c("/demo/block/basen", { reason: "Awaria instalacji" })).data
      .affected,
    1,
  );
  const cancelled = (await c("/reservations")).data[0];
  assert.equal(cancelled.status, "cancelled_by_operator");
  assert.match(cancelled.refund, /Zwrot/);
  assert.equal(
    (
      await c("/demo/scan", {
        token: r.token,
        facility: "basen",
        simulateTime: true,
      })
    ).status,
    409,
  );
  assert.equal((await hold(c)).status, 409);
  await c("/demo/block/basen", undefined, "DELETE");
  assert.equal((await hold(c)).status, 201);
  assert.equal(
    (await c("/reservations")).data.find((x) => x.id === r.id).status,
    "cancelled_by_operator",
  );
});
test("anulowanie zwalnia limit, rezerwacje i zdjęcia są przypisane do przeglądarki", async () => {
  const a = await client(),
    b = await client(),
    r = await paid(a);
  assert.deepEqual((await b("/reservations")).data, []);
  assert.equal((await b(`/reservations/${r.id}/cancel`, {})).status, 404);
  await a("/reports", {
    facility: "basen",
    place: "Szatnia",
    description: "Opis usterki zgłoszonej przez użytkownika.",
  });
  assert.deepEqual((await b("/reports")).data, []);
  assert.equal(
    (await a(`/reservations/${r.id}/cancel`, {})).data.status,
    "cancelled",
  );
  assert.equal(
    (await a("/availability/basen?date=" + nextDay())).data.find(
      (s) => s.time === "16:00",
    ).remaining,
    12,
  );
});
test("dane demo przetrwają ponowne uruchomienie bazy", () => {
  const dir = mkdtempSync(join(tmpdir(), "po-lekcjach-"));
  try {
    const file = join(dir, "demo.sqlite");
    const a = createStore(file);
    const r = a.hold("session", {
      facility: "orlik",
      date: nextDay(),
      time: "16:00",
      people: 2,
      requestKey: "persistent-request",
    });
    a.db.close();
    const b = createStore(file);
    assert.equal(b.list("session")[0].id, r.id);
    b.db.close();
  } finally {
    rmSync(dir, { recursive: true });
  }
});
test("wyłączenie trybu demo blokuje API zamiast uruchamiać pozorną sprzedaż", async () => {
  const production = createApp({ demo: false });
  let s;
  await new Promise((r) => (s = production.listen(0, "127.0.0.1", r)));
  try {
    assert.equal(
      (await fetch(`http://127.0.0.1:${s.address().port}/api/catalog`)).status,
      503,
    );
  } finally {
    s.close();
    s.closeAllConnections();
    production.locals.store.db.close();
  }
});
