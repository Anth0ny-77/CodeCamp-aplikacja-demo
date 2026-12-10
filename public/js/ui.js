const paths = {
  compass:
    '<circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5z"/>',
  map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  ticket:
    '<path d="M3 8V5h18v3a4 4 0 0 0 0 8v3H3v-3a4 4 0 0 0 0-8ZM15 5v3m0 3v2m0 3v3"/>',
  heart:
    '<path d="M20.8 4.7a5.5 5.5 0 0 0-7.8 0L12 5.8l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.5a5.5 5.5 0 0 0 0-7.8Z"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 5 2c-2 1-2 2-2 3m0 3h.01"/>',
  scan: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5M7 12h10M7 8v8m10-8v8"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 11h18"/>',
  search: '<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  back: '<path d="M20 12H4m6-6-6 6 6 6"/>',
  pool: '<path d="M3 17q2-2 4 0t4 0 4 0 4 0M3 21q2-2 4 0t4 0 4 0 4 0M7 14V5a2 2 0 0 1 4 0m3 11V5a2 2 0 0 1 4 0M7 8h7M7 12h7"/>',
  ball: '<circle cx="12" cy="12" r="9"/><path d="m12 7 5 4-2 6H9l-2-6 5-4Zm0-4v4m9 2-4 2m.5 8L15 17m-6 0-3 2M3 9l4 2"/>',
  hall: '<path d="m3 8 9-5 9 5v13H3ZM7 21V10h10v11M3 8h18M10 14h4"/>',
  tennis:
    '<ellipse cx="14" cy="9" rx="6" ry="8" transform="rotate(40 14 9)"/><path d="m8 15-6 7m8-18 9 9M6 9l9 9m-4-3 7-8"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  phone: '<path d="m5 3 4 4-2 3q2 5 7 7l3-2 4 4-3 3Q4 20 2 6Z"/>',
  warning: '<path d="m12 3 10 18H2ZM12 9v5m0 3h.01"/>',
};
export const icon = (name) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.ball}</svg>`;
export const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export const dateLabel = (d) =>
  new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "long" }).format(
    new Date(d + "T12:00:00Z"),
  );
export const money = (n) => `${n} zł`;
export const statuses = {
  held: "Miejsce zablokowane",
  pending: "Potwierdzamy płatność",
  failed: "Płatność nieudana",
  confirmed: "Potwierdzona",
  expired: "Blokada wygasła",
  cancelled: "Anulowana",
  cancelled_by_operator: "Wizyta odwołana",
};
export const status = (r) =>
  `<span class="status ${["held", "pending", "failed"].includes(r.status) ? "pending" : ["expired", "cancelled", "cancelled_by_operator"].includes(r.status) ? "cancelled" : ""}">${r.used && r.status === "confirmed" ? "Wejście wykorzystane" : statuses[r.status] || esc(r.status)}</span>`;
export function toast(message) {
  const t = document.getElementById("toast");
  t.textContent = message;
  t.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove("show"), 4000);
}
export async function api(url, body, method) {
  const response = await fetch("/api" + url, {
    method: method || (body ? "POST" : "GET"),
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  if (!response.ok)
    throw new Error(data.error || "Nie udało się wykonać operacji.");
  return data;
}
export function safeLocal(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) || fallback;
  } catch {
    return fallback;
  }
}
export const typeIcon = (f) =>
  ({
    Basen: "pool",
    "Hala sportowa": "hall",
    Boisko: "ball",
    "Kort tenisowy": "tennis",
  })[f.type];
