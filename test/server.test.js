// Testy serwera: strona, nagłówki bezpieczeństwa, biblioteka mapy, brak starych API.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/index.js';

let server, base;
before(async () => { await new Promise((r) => { server = createApp().listen(0, '127.0.0.1', r); }); base = `http://127.0.0.1:${server.address().port}`; });
after(() => { server?.close(); server?.closeAllConnections?.(); });

test('strona główna: tytuł „x”, nagłówki bezpieczeństwa', async () => {
  const r = await fetch(base + '/');
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.match(html, /<title>x<\/title>/);
  assert.match(html, /<h1 class="brand">x<\/h1>/);
  assert.match(r.headers.get('content-security-policy'), /script-src 'self'/);
  assert.equal(r.headers.get('x-frame-options'), 'DENY');
  assert.equal(r.headers.get('referrer-policy'), 'no-referrer');
  assert.equal(r.headers.get('x-powered-by'), null);
});

test('manifest i ikony: nazwa „x”', async () => {
  const m = await (await fetch(base + '/manifest.webmanifest')).json();
  assert.equal(m.name, 'x'); assert.equal(m.short_name, 'x');
  for (const i of m.icons) assert.equal((await fetch(base + i.src)).status, 200, i.src);
});

test('biblioteka mapy (wersja zgodna z CSP) i healthz', async () => {
  assert.equal((await fetch(base + '/vendor/maplibre/maplibre-gl-csp.js')).status, 200);
  assert.equal((await fetch(base + '/vendor/maplibre/maplibre-gl-csp-worker.js')).status, 200);
  assert.deepEqual(await (await fetch(base + '/healthz')).json(), { ok: true });
});

test('bez danych, kont i czatu: stare API nie istnieją', async () => {
  for (const p of ['/api/catalog', '/api/session', '/api/groups']) {
    const r = await fetch(base + p);
    assert.ok(!/json/.test(r.headers.get('content-type') || ''), p); // dostaje tylko stronę aplikacji
  }
});
