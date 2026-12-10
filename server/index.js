// x – serwer statyczny: aplikacja (PWA), biblioteka mapy i nagłówki bezpieczeństwa. Bez bazy danych i bez kont.
import express from 'express';
import path from 'node:path';
import { securityHeaders } from './security.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
  app.use(securityHeaders);
  app.get('/healthz', (_req, res) => res.json({ ok: true }));
  app.use('/vendor/maplibre', express.static(path.join(ROOT, 'node_modules', 'maplibre-gl', 'dist'), { maxAge: '7d' }));
  app.use(express.static(path.join(ROOT, 'public'), {
    setHeaders: (res, file) => { if (/\.(html|webmanifest)$|sw\.js$/.test(file)) res.setHeader('Cache-Control', 'no-cache'); },
  }));
  app.get(/^\/(?!vendor\/).*/, (_req, res) => res.sendFile(path.join(ROOT, 'public', 'index.html')));
  return app;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT || 3000);
  const host = process.env.HOST || '127.0.0.1';
  createApp().listen(port, host, () => console.log(`x: http://${host}:${port}`));
}
