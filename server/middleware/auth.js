import { config } from '../config.js';

/**
 * Who is calling?
 *
 * AUTH_MODE=easyauth: deploy behind Azure App Service Authentication (Easy Auth)
 *   with Microsoft Entra ID and "require authentication". App Service strips any
 *   client-supplied X-MS-CLIENT-PRINCIPAL header and injects its own after login,
 *   so its presence proves an authenticated employee. Do NOT use this mode on a
 *   host that does not strip that header.
 *
 * AUTH_MODE=none: development only. Treated as unauthenticated in production.
 *
 * We never log or store the principal's identity.
 */
export function resolveAuth(req, _res, next) {
  req.authenticated = false;
  if (config.authMode === 'easyauth') {
    req.authenticated = Boolean(req.get('x-ms-client-principal'));
  } else if (!config.isProd) {
    req.authenticated = true;
  }
  next();
}

export function requireAuth(req, res, next) {
  if (!req.authenticated) return res.status(401).json({ error: 'Sign in with your company account to use this feature.' });
  next();
}
