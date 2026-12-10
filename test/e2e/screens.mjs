import { chromium, devices } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { createApp } from "../../server/index.js";
let testServer, testApp;
if (!process.env.BASE) {
  testApp = createApp();
  await new Promise((resolve) => {
    testServer = testApp.listen(0, "127.0.0.1", resolve);
  });
}
const BASE =
  process.env.BASE || `http://127.0.0.1:${testServer.address().port}`;
const OUT = new URL("./out/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
let checks = 0;
try {
  for (const [name, device] of [
    ["desktop", { viewport: { width: 1440, height: 1100 } }],
    ["iphone", devices["iPhone 14"]],
    ["android", devices["Pixel 7"]],
  ]) {
    const context = await browser.newContext({ ...device, locale: "pl-PL" }),
      page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("dialog", (d) => d.accept());
    await page.goto(BASE);
    await page.locator(".facility-card").first().waitFor();
    await page.screenshot({ path: `${OUT}${name}-home.png`, fullPage: true });
    assert.match(await page.title(), /Po lekcjach/);
    assert.equal(await page.locator(".facility-card").count(), 4);
    checks += 2;
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "No horizontal overflow",
    );
    checks++;
    await page.locator(".favorite").first().click();
    await page.goto(BASE + "/#/ulubione");
    await page.locator(".facility-card").first().waitFor();
    assert.equal(await page.locator(".facility-card").count(), 1);
    checks++;
    await page.goto(BASE + "/#/obiekt/basen");
    await page.locator("#bookingDate").waitFor();
    const { days } = await (
      await context.request.get(BASE + "/api/catalog")
    ).json();
    await page.locator("#bookingDate").fill(days[1]);
    await page.locator("#bookingDate").dispatchEvent("change");
    await page.locator('.slot[data-time="16:00"]:not([disabled])').waitFor();
    await page.locator('.slot[data-time="16:00"]').click();
    await page.locator("#people").fill("2");
    await page.locator("#accept").check();
    await page.screenshot({ path: `${OUT}${name}-detail.png`, fullPage: true });
    await page.locator("#reserveBtn").click();
    await page.locator('[data-pay="start"]').waitFor();
    assert.match(
      await page.locator(".summary-line.total").innerText(),
      /40 zł/,
    );
    checks++;
    await page.locator('[data-pay="start"]').click();
    await page.locator('[data-pay="confirm"]').waitFor();
    assert.match(await page.locator(".status").innerText(), /Potwierdzamy/);
    assert.equal(await page.locator("#ticketQR").count(), 0);
    checks += 2;
    await page.locator('[data-pay="confirm"]').click();
    await page.locator("#ticketQR").waitFor();
    await page.locator("#ticketQR").evaluate((img) => img.decode());
    const qr = await page.locator("#ticketQR").evaluate((img) => {
      const c = document.createElement("canvas");
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext("2d");
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, c.width, c.height);
      return window.jsQR(data.data, data.width, data.height)?.data;
    });
    assert.match(qr, /^POLEKCJACH-DEMO:/);
    checks++;
    await page.screenshot({ path: `${OUT}${name}-ticket.png`, fullPage: true });
    const ticketUrl = page.url();
    const deskContext = await browser.newContext({
        viewport: { width: 1280, height: 960 },
      }),
      desk = await deskContext.newPage();
    desk.on("dialog", (d) => d.accept());
    await desk.goto(BASE + "/#/demo");
    await desk.locator("#scanToken").waitFor({ state: "attached" });
    await desk.locator("#simulateTime").check();
    await desk.locator("details summary").click();
    await desk.locator("#scanToken").fill(qr);
    await desk.locator("#manualScan button").click();
    await desk.getByText("Wejście dozwolone", { exact: false }).waitFor();
    checks++;
    await desk.locator("#manualScan button").click();
    await desk
      .getByText("Bilet został już wykorzystany.", { exact: false })
      .waitFor();
    checks++;
    const tickets = await (
      await context.request.get(BASE + "/api/reservations")
    ).json();
    const r = tickets.at(-1);
    await desk
      .locator(`[data-desk="locker"][data-id="${r.id}"][data-op="issue"]`)
      .click();
    await desk
      .locator(`[data-desk="locker"][data-id="${r.id}"][data-op="return"]`)
      .waitFor();
    checks++;
    await page.reload();
    await page.getByText(/Opaska \/ szafka nr/).waitFor();
    await page.screenshot({ path: `${OUT}${name}-locker.png`, fullPage: true });
    await desk
      .locator(`[data-desk="locker"][data-id="${r.id}"][data-op="return"]`)
      .click();
    await page.goto(BASE + "/#/zgloszenie/basen");
    await page.locator("#place").fill("Szatnia przy basenie");
    await page
      .locator("#description")
      .fill("Zastane pęknięcie na klamce drzwi. Zgłoszenie demonstracyjne.");
    await page
      .locator("#damagePhoto")
      .setInputFiles(
        new URL("./fixtures/avatar-gps.jpg", import.meta.url).pathname,
      );
    await page.locator("#photoPreview:not([hidden])").waitFor();
    await page.locator("#urgent").check();
    await page.locator("#urgentNotice:not([hidden])").waitFor();
    await page.locator("#reportForm button[type=submit]").click();
    await page.locator(".report-status").waitFor();
    assert.match(
      await page.locator(".report-status").first().innerText(),
      /Zgłoszona/,
    );
    checks++;
    await desk.reload();
    await desk.locator('[data-desk="report-block"]').first().waitFor();
    await desk.locator('[data-desk="report"]').first().click();
    await desk
      .locator("#deskReports .status")
      .filter({ hasText: "Weryfikacja" })
      .first()
      .waitFor();
    await desk.locator('[data-desk="report-block"]').first().click();
    await desk.locator("#blockForm button").click();
    await desk.locator('[data-desk="unblock"][data-id="basen"]').waitFor();
    await page.goto(ticketUrl);
    await page
      .getByText("Obiekt odwołał Twoją wizytę.", { exact: false })
      .waitFor();
    assert.equal(await page.locator("#ticketQR").count(), 0);
    checks++;
    await page.screenshot({
      path: `${OUT}${name}-cancelled.png`,
      fullPage: true,
    });
    await desk.locator('[data-desk="unblock"][data-id="basen"]').click();
    await desk
      .locator('[data-desk="unblock"][data-id="basen"]')
      .waitFor({ state: "detached" });
    await deskContext.close();
    await page.goto(BASE + "/#/profile");
    await page.locator("#pf-new-nick").fill("Ola");
    await page.locator("form.profile button[type=submit]").click();
    await page.locator("#pf-nick").waitFor();
    await page.reload();
    await page.locator("#pf-nick").waitFor();
    assert.equal(await page.locator("#pf-nick").inputValue(), "Ola");
    checks++;
    await page.goto(BASE + "/#/mapa");
    await page.locator(".maplibregl-canvas").waitFor();
    assert.equal(await page.locator(".map-marker").count(), 4);
    checks++;
    assert.deepEqual(errors, []);
    checks++;
    console.log(
      `✓ ${name}: rezerwacja, potwierdzenie płatności, odczyt QR, powtórny skan, szafka, szkoda, odwołanie, profil, mapa`,
    );
    await context.close();
  }
  // Bezpłatna rezerwacja i odczyt wcześniej pobranego biletu offline.
  const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
    }),
    page = await ctx.newPage();
  await page.goto(BASE + "/#/obiekt/orlik");
  await page.locator("#bookingDate").waitFor();
  const { days } = await (await ctx.request.get(BASE + "/api/catalog")).json();
  await page.locator("#bookingDate").fill(days[2]);
  await page.locator("#bookingDate").dispatchEvent("change");
  await page.locator('.slot[data-time="17:00"]:not([disabled])').waitFor();
  await page.locator('.slot[data-time="17:00"]').click();
  await page.locator("#accept").check();
  await page.locator("#reserveBtn").click();
  await page.locator("#ticketQR").waitFor();
  await page.locator("#ticketQR").evaluate((img) => img.decode());
  await page.waitForFunction(() =>
    Object.keys(localStorage).some((k) => k.startsWith("polekcjach.ticket.")),
  );
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await ctx.setOffline(true);
  await page.reload();
  await page.getByText("Tryb offline:", { exact: false }).waitFor();
  await page.locator("#ticketQR").evaluate((img) => img.decode());
  checks++;
  console.log("✓ Bezpłatna rezerwacja i zapisany QR dostępny offline");
  await ctx.close();
  console.log(`${checks} sprawdzeń OK`);
} finally {
  await browser.close();
  testServer?.close();
  testServer?.closeAllConnections();
  testApp?.locals.store.db.close();
}
