import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import QRCode from "qrcode";
import { securityHeaders } from "./security.js";
import { facilities, days } from "./catalog.js";
import { createStore, ApiError } from "./store.js";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export function createApp({ filename = ":memory:", demo = true } = {}) {
  const app = express();
  const store = createStore(filename);
  app.locals.store = store;
  app.disable("x-powered-by");
  if (process.env.TRUST_PROXY === "1") app.set("trust proxy", 1);
  app.use(securityHeaders);
  app.use(express.json({ limit: "1mb" }));
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (!demo)
      return res.status(503).json({
        error:
          "To aplikacja demonstracyjna. Sprzedaż produkcyjna nie jest dostępna.",
      });
    if (
      req.method !== "GET" &&
      req.headers.origin &&
      new URL(req.headers.origin).host !== req.headers.host
    )
      return res.status(403).json({ error: "Niedozwolone źródło żądania." });
    let session = req.headers.cookie?.match(
      /(?:^|; )polekcjach=([a-f0-9]{48})(?:;|$)/,
    )?.[1];
    if (!session) {
      session = randomBytes(24).toString("hex");
      res.cookie("polekcjach", session, {
        httpOnly: true,
        sameSite: "lax",
        secure: req.secure || req.headers["x-forwarded-proto"] === "https",
        maxAge: 30 * 86400000,
      });
    }
    req.sessionId = session;
    next();
  });
  const safe = (r) => {
    const { session, requestKey, ...rest } = r;
    return rest;
  };
  app.get("/healthz", (_req, res) => res.json({ ok: true }));
  app.get("/api/catalog", (_req, res) =>
    res.json({ facilities, days: days(), demo: true, holdMinutes: 10 }),
  );
  app.get("/api/availability/:id", (req, res) =>
    res.json(store.availability(req.params.id, req.query.date)),
  );
  app.get("/api/reservations", (req, res) =>
    res.json(store.list(req.sessionId).map(safe)),
  );
  app.post("/api/reservations", (req, res) =>
    res.status(201).json(safe(store.hold(req.sessionId, req.body))),
  );
  app.post("/api/reservations/:id/payment", (req, res) =>
    res.json(
      safe(store.payment(req.sessionId, req.params.id, req.body.action)),
    ),
  );
  app.post("/api/reservations/:id/cancel", (req, res) =>
    res.json(safe(store.cancel(req.sessionId, req.params.id))),
  );
  app.get("/api/reservations/:id/qr", async (req, res, next) => {
    try {
      const r = store.reservation(req.params.id, req.sessionId);
      if (r.status !== "confirmed")
        throw new ApiError(409, "Bilet nie jest aktywny.");
      res.type("svg").send(
        await QRCode.toString(`POLEKCJACH-DEMO:${r.token}`, {
          type: "svg",
          margin: 2,
          width: 280,
          errorCorrectionLevel: "M",
        }),
      );
    } catch (e) {
      next(e);
    }
  });
  app.get("/api/reports", (req, res) =>
    res.json(store.reports(req.sessionId).map(safe)),
  );
  app.post("/api/reports", (req, res) =>
    res.status(201).json(safe(store.report(req.sessionId, req.body))),
  );
  // Publiczna stacja TYLKO do prezentacji. Nigdy nie używać z danymi rzeczywistych klientów.
  app.get("/api/demo/desk", (_req, res) => {
    const d = store.desk();
    res.json({
      ...d,
      reservations: d.reservations.map(safe),
      reports: d.reports.map(safe),
    });
  });
  app.post("/api/demo/scan", (req, res) =>
    res.json(
      safe(
        store.scan(
          req.body.token,
          req.body.facility,
          req.body.simulateTime === true,
        ),
      ),
    ),
  );
  app.post("/api/demo/locker/:id", (req, res) =>
    res.json(safe(store.locker(req.params.id, req.body.action))),
  );
  app.post("/api/demo/block/:id", (req, res) =>
    res.json(store.block(req.params.id, req.body.reason)),
  );
  app.delete("/api/demo/block/:id", (req, res) =>
    res.json(store.unblock(req.params.id)),
  );
  app.post("/api/demo/reports/:id", (req, res) =>
    res.json(store.updateReport(req.params.id, req.body.status)),
  );
  app.use("/api", (_req, res) =>
    res.status(404).json({ error: "Nie znaleziono endpointu." }),
  );
  app.use((err, _req, res, _next) =>
    res.status(err.status || 500).json({
      error: err.status ? err.message : "Błąd serwera. Spróbuj ponownie.",
    }),
  );
  app.use(
    "/vendor/maplibre",
    express.static(path.join(ROOT, "node_modules/maplibre-gl/dist")),
  );
  app.get("/vendor/jsqr.js", (_req, res) =>
    res.sendFile(path.join(ROOT, "node_modules/jsqr/dist/jsQR.js")),
  );
  app.use(
    express.static(path.join(ROOT, "public"), {
      setHeaders: (res, file) => {
        if (/\.(html|webmanifest)$|sw\.js$/.test(file))
          res.setHeader("Cache-Control", "no-cache");
      },
    }),
  );
  app.get(/^\/(?!vendor\/).*/, (_req, res) =>
    res.sendFile(path.join(ROOT, "public/index.html")),
  );
  return app;
}
if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) === path.resolve(process.argv[1])
) {
  const port = Number(process.env.PORT || 3000),
    host = process.env.HOST || "0.0.0.0";
  createApp({
    filename: path.resolve(
      process.env.DATA_DIR || path.join(ROOT, "data"),
      "demo.sqlite",
    ),
    demo: process.env.DEMO_MODE !== "0",
  }).listen(port, host, () =>
    console.log(`Po lekcjach · DEMO: http://${host}:${port}`),
  );
}
