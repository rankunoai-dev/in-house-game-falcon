/** Minimal security headers + an in-memory rate limiter (no extra dependencies). */
export function securityHeaders(_req, res, next) {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Frame-Options': 'DENY',
    'Cross-Origin-Resource-Policy': 'same-site',
  });
  next();
}

export function rateLimit({ windowMs, max }) {
  const hits = new Map();
  setInterval(() => hits.clear(), windowMs).unref();
  return (req, res, next) => {
    const key = req.ip || 'unknown';
    const n = (hits.get(key) || 0) + 1;
    hits.set(key, n);
    if (n > max) return res.status(429).json({ error: 'Too many requests. Take a chai break.' });
    next();
  };
}

/** Access log without query strings (search terms may contain names). */
export function quietLogger(req, res, next) {
  const start = Date.now();
  res.on('finish', () => {
    const path = req.originalUrl.split('?')[0].replace(/\/api\/assets\/(masks|file)\/[^/]+$/, '/api/assets/$1/:id');
    console.log(`${req.method} ${path} ${res.statusCode} ${Date.now() - start}ms`);
  });
  next();
}
