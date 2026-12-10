import { DatabaseSync } from "node:sqlite";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { facilities, days, slotInfo } from "./catalog.js";
export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const requireThat = (ok, message, status = 400) => {
  if (!ok) throw new ApiError(status, message);
};
export function createStore(filename = ":memory:") {
  if (filename !== ":memory:")
    mkdirSync(dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS reservations (id TEXT PRIMARY KEY, session TEXT NOT NULL, requestKey TEXT NOT NULL, facility TEXT NOT NULL, date TEXT NOT NULL, time TEXT NOT NULL, people INTEGER NOT NULL, units INTEGER NOT NULL, amount INTEGER NOT NULL, status TEXT NOT NULL, expires INTEGER NOT NULL, token TEXT UNIQUE, used INTEGER DEFAULT 0, locker TEXT, refund TEXT, UNIQUE(session, requestKey));
    CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY, session TEXT NOT NULL, facility TEXT NOT NULL, place TEXT NOT NULL, description TEXT NOT NULL, urgent INTEGER NOT NULL, photo TEXT, status TEXT NOT NULL, created TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS blocks (facility TEXT PRIMARY KEY, reason TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY, reservation TEXT, action TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP);`);
  const all = (sql, ...args) => db.prepare(sql).all(...args);
  const get = (sql, ...args) => db.prepare(sql).get(...args);
  const run = (sql, ...args) => db.prepare(sql).run(...args);
  function atomic(fn) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const r = fn();
      db.exec("COMMIT");
      return r;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  function expire() {
    run(
      "UPDATE reservations SET status='expired' WHERE status IN ('held','pending','failed') AND expires<=?",
      Date.now(),
    );
  }
  function facility(id) {
    const f = facilities.find((f) => f.id === id);
    requireThat(f, "Nie znaleziono obiektu.", 404);
    return f;
  }
  function reservation(id, session) {
    expire();
    const r = get(
      "SELECT * FROM reservations WHERE id=? AND session=?",
      id,
      session,
    );
    requireThat(r, "Nie znaleziono rezerwacji.", 404);
    return r;
  }
  function availability(id, date) {
    expire();
    const f = facility(id);
    requireThat(
      days().includes(date),
      "Wybierz dzień z najbliższego tygodnia.",
    );
    const block = get("SELECT * FROM blocks WHERE facility=?", id);
    return Array.from({ length: 14 }, (_, i) => {
      const slot = slotInfo(f, date, `${String(i + 8).padStart(2, "0")}:00`);
      const occupied = get(
        "SELECT coalesce(sum(units),0) n FROM reservations WHERE facility=? AND date=? AND time=? AND status IN ('held','pending','failed','confirmed')",
        id,
        date,
        slot.time,
      ).n;
      const remaining = f.capacity - occupied;
      return {
        ...slot,
        remaining: Math.max(0, remaining),
        reason: block
          ? "Obiekt czasowo wyłączony"
          : slot.reason || (remaining <= 0 ? "Brak wolnych miejsc" : null),
      };
    });
  }
  function log(id, action) {
    run("INSERT INTO events(reservation,action) VALUES(?,?)", id, action);
  }
  return {
    db,
    facility,
    availability,
    reservation,
    list(session) {
      expire();
      return all(
        "SELECT * FROM reservations WHERE session=? ORDER BY date,time",
        session,
      );
    },
    hold(session, b) {
      return atomic(() => {
        expire();
        requireThat(
          typeof b.requestKey === "string" && b.requestKey.length <= 80,
          "Brak identyfikatora żądania.",
        );
        const existing = get(
          "SELECT * FROM reservations WHERE session=? AND requestKey=?",
          session,
          b.requestKey,
        );
        if (existing) return existing;
        const f = facility(b.facility);
        requireThat(
          Number.isInteger(b.people) && b.people > 0 && b.people <= f.maxPeople,
          `Liczba osób: 1–${f.maxPeople}.`,
        );
        const slot = availability(f.id, b.date).find((s) => s.time === b.time);
        requireThat(slot, "Nieprawidłowy termin.");
        const units = f.capacity > 1 ? b.people : 1;
        requireThat(
          !slot.reason && slot.remaining >= units,
          slot.reason || "Za mało wolnych miejsc.",
          409,
        );
        const id = randomUUID(),
          expires = Date.now() + 10 * 60000;
        run(
          "INSERT INTO reservations(id,session,requestKey,facility,date,time,people,units,amount,status,expires) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
          id,
          session,
          b.requestKey,
          f.id,
          b.date,
          b.time,
          b.people,
          units,
          f.price * (f.capacity > 1 ? b.people : 1),
          f.price === 0 ? "confirmed" : "held",
          expires,
        );
        if (f.price === 0)
          run(
            "UPDATE reservations SET token=? WHERE id=?",
            randomBytes(24).toString("hex"),
            id,
          );
        log(id, "Utworzenie rezerwacji demo");
        return reservation(id, session);
      });
    },
    payment(session, id, action) {
      return atomic(() => {
        const r = reservation(id, session);
        if (r.status === "confirmed") return r;
        requireThat(
          ["held", "pending", "failed"].includes(r.status),
          "Blokada wygasła lub wizyta została odwołana. Wybierz dostępny termin ponownie.",
          409,
        );
        requireThat(
          !get("SELECT * FROM blocks WHERE facility=?", r.facility),
          "Obiekt czasowo wyłączony.",
          409,
        );
        const status = {
          start: "pending",
          fail: "failed",
          confirm: "confirmed",
        }[action];
        requireThat(status, "Nieprawidłowa akcja płatności.");
        requireThat(
          action !== "confirm" || r.status === "pending",
          "Najpierw rozpocznij płatność testową.",
          409,
        );
        run(
          "UPDATE reservations SET status=?,token=? WHERE id=?",
          status,
          status === "confirmed" ? randomBytes(24).toString("hex") : null,
          id,
        );
        log(id, `Symulacja płatności: ${status}`);
        return reservation(id, session);
      });
    },
    cancel(session, id) {
      return atomic(() => {
        const r = reservation(id, session);
        requireThat(
          ["held", "pending", "failed", "confirmed"].includes(r.status) &&
            !r.used,
          "Nie można anulować tej rezerwacji.",
          409,
        );
        const slot = slotInfo(facility(r.facility), r.date, r.time);
        requireThat(
          r.status !== "confirmed" ||
            (slot && slot.start - Date.now() >= 3600000),
          "Anulowanie jest możliwe do godziny przed wizytą.",
          409,
        );
        run(
          "UPDATE reservations SET status='cancelled',refund=? WHERE id=?",
          r.status === "confirmed" && r.amount
            ? "Zwrot w toku · symulacja"
            : null,
          id,
        );
        log(id, "Anulowanie przez mieszkańca");
        return reservation(id, session);
      });
    },
    scan(token, id, simulateTime = false) {
      return atomic(() => {
        expire();
        const r = get("SELECT * FROM reservations WHERE token=?", token);
        requireThat(r, "Kod nie jest biletem tego systemu demo.", 404);
        requireThat(r.facility === id, "Bilet dotyczy innego obiektu.", 409);
        requireThat(
          r.status === "confirmed",
          "Bilet nieaktywny lub wizyta odwołana.",
          409,
        );
        requireThat(
          !get("SELECT * FROM blocks WHERE facility=?", id),
          "Obiekt czasowo wyłączony.",
          409,
        );
        requireThat(
          !r.used,
          "Bilet został już wykorzystany. Ponowne wejście niedozwolone.",
          409,
        );
        const s = slotInfo(facility(id), r.date, r.time);
        requireThat(
          s &&
            (simulateTime ||
              (Date.now() >= s.start - 15 * 60000 && Date.now() <= s.endAt)),
          "Bilet poza dozwolonym terminem.",
          409,
        );
        run("UPDATE reservations SET used=1 WHERE id=? AND used=0", r.id);
        log(
          r.id,
          `Wejście grupy: ${r.people} osób${simulateTime ? " · symulacja czasu" : ""}`,
        );
        return {
          ...get("SELECT * FROM reservations WHERE id=?", r.id),
          message: "Wejście dozwolone",
          simulatedTime: simulateTime,
        };
      });
    },
    report(session, b) {
      facility(b.facility);
      requireThat(
        typeof b.place === "string" &&
          b.place.trim().length >= 2 &&
          b.place.length <= 100,
        "Podaj miejsce usterki.",
      );
      requireThat(
        typeof b.description === "string" &&
          b.description.trim().length >= 10 &&
          b.description.length <= 2000,
        "Opisz usterkę (10–2000 znaków).",
      );
      requireThat(
        !b.photo ||
          (typeof b.photo === "string" &&
            b.photo.length < 700000 &&
            /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(b.photo)),
        "Zdjęcie musi być pomniejszonym plikiem JPEG.",
      );
      const id = randomUUID();
      run(
        "INSERT INTO reports VALUES(?,?,?,?,?,?,?,?,?)",
        id,
        session,
        b.facility,
        b.place.trim(),
        b.description.trim(),
        b.urgent ? 1 : 0,
        b.photo || null,
        "Zgłoszona",
        new Date().toISOString(),
      );
      return get("SELECT * FROM reports WHERE id=?", id);
    },
    reports(session) {
      return all(
        "SELECT * FROM reports WHERE session=? ORDER BY created DESC",
        session,
      );
    },
    desk() {
      expire();
      return {
        reservations: all("SELECT * FROM reservations ORDER BY date,time"),
        reports: all("SELECT * FROM reports ORDER BY created DESC"),
        blocks: all("SELECT * FROM blocks"),
        events: all("SELECT * FROM events ORDER BY id DESC LIMIT 50"),
      };
    },
    locker(id, action) {
      return atomic(() => {
        const r = get("SELECT * FROM reservations WHERE id=?", id);
        requireThat(r && r.used, "Najpierw potwierdź wejście.", 409);
        requireThat(
          r.facility === "basen" || r.facility === "hala",
          "Na tym obiekcie nie wydajemy szafek.",
        );
        if (action === "issue") {
          requireThat(
            r.status === "confirmed" && !r.locker,
            "Opaska została wydana lub bilet jest nieaktywny.",
            409,
          );
          const occupied = all(
            "SELECT locker FROM reservations WHERE locker IS NOT NULL AND locker!='returned'",
          ).map((r) => r.locker);
          const locker = Array.from({ length: 40 }, (_, i) =>
            String(i + 1),
          ).find((n) => !occupied.includes(n));
          requireThat(locker, "Brak wolnych szafek.", 409);
          run("UPDATE reservations SET locker=? WHERE id=?", locker, id);
          log(id, `Wydanie opaski/szafki ${locker} · symulacja`);
        } else {
          requireThat(
            action === "return" && r.locker && r.locker !== "returned",
            "Nie wydano opaski.",
            409,
          );
          run("UPDATE reservations SET locker='returned' WHERE id=?", id);
          log(id, "Zwrot opaski i potwierdzone zwolnienie szafki · symulacja");
        }
        return get("SELECT * FROM reservations WHERE id=?", id);
      });
    },
    block(id, reason) {
      return atomic(() => {
        facility(id);
        requireThat(
          typeof reason === "string" &&
            reason.trim().length >= 5 &&
            reason.length <= 500,
          "Podaj powód blokady (5–500 znaków).",
        );
        run("INSERT OR REPLACE INTO blocks VALUES(?,?)", id, reason);
        const impacted = all(
          "SELECT * FROM reservations WHERE facility=? AND status IN ('held','pending','failed','confirmed')",
          id,
        );
        for (const r of impacted) {
          run(
            "UPDATE reservations SET status='cancelled_by_operator',refund=? WHERE id=?",
            r.status === "confirmed" && r.amount
              ? "Zwrot w toku · symulacja"
              : "Wybierz nowy termin; bez obciążenia",
            r.id,
          );
          log(r.id, `Odwołanie: ${reason} · powiadomienie w aplikacji`);
        }
        return { affected: impacted.length };
      });
    },
    unblock(id) {
      facility(id);
      run("DELETE FROM blocks WHERE facility=?", id);
      return { ok: true };
    },
    updateReport(id, status) {
      const r = get("SELECT * FROM reports WHERE id=?", id);
      requireThat(r, "Brak zgłoszenia.", 404);
      const stages = [
        "Zgłoszona",
        "Weryfikacja",
        "Wyjaśnienia",
        "Rozstrzygnięta",
      ];
      requireThat(
        stages.indexOf(status) === stages.indexOf(r.status) + 1,
        "Nieprawidłowa zmiana statusu.",
        409,
      );
      run("UPDATE reports SET status=? WHERE id=?", status, id);
      return { ok: true };
    },
  };
}
