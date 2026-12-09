import crypto from 'node:crypto';
import { config } from '../config.js';

/**
 * Compact HMAC-signed tokens: base64url(json).base64url(hmac).
 * Used for short-lived asset URLs and leaderboard round sessions.
 */
let devSecret = null;
function secret() {
  if (config.sessionSecret && !config.sessionSecret.startsWith('replace-with')) return config.sessionSecret;
  // Development fallback: random per process, so tokens die on restart.
  if (!devSecret) devSecret = crypto.randomBytes(48).toString('hex');
  return devSecret;
}

const b64 = (buf) => Buffer.from(buf).toString('base64url');

export function sign(payload, ttlSeconds) {
  const body = { ...payload, exp: Math.floor(Date.now() / 1000) + ttlSeconds };
  const data = b64(JSON.stringify(body));
  const mac = crypto.createHmac('sha256', secret()).update(data).digest('base64url');
  return `${data}.${mac}`;
}

export function verify(token) {
  if (typeof token !== 'string' || token.length > 2048) return null;
  const [data, mac] = token.split('.');
  if (!data || !mac) return null;
  const expected = crypto.createHmac('sha256', secret()).update(data).digest('base64url');
  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const body = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (typeof body.exp !== 'number' || body.exp < Math.floor(Date.now() / 1000)) return null;
    return body;
  } catch {
    return null;
  }
}
