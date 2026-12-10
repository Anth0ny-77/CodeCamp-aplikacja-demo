// Nagłówki bezpieczeństwa: CSP (tylko własne skrypty, kafelki mapy z OpenFreeMap), bez referera, bez osadzania w ramkach.
export function securityHeaders(_req, res, next) {
  res.setHeader(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://tiles.openfreemap.org",
      "connect-src 'self' https://tiles.openfreemap.org",
      "font-src 'self'",
      "worker-src 'self' blob:",
      "child-src 'self' blob:",
      "manifest-src 'self'",
      "base-uri 'none'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join("; "),
  );
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader(
    "Permissions-Policy",
    "geolocation=(self), camera=(self), microphone=(), payment=()",
  );
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  next();
}
