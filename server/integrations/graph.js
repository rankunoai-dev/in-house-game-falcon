import { config } from '../config.js';

/**
 * Minimal Microsoft Graph client (client-credentials flow, app-only).
 * Recommended permission: Sites.Selected, granted to ONE site only.
 * Tokens stay in server memory and are never sent to the browser or logged.
 *
 * NOTE: written against the documented Graph v1.0 endpoints but NOT yet tested
 * against the real tenant (no credentials were available). See docs/SHAREPOINT.md.
 */
let cached = { token: '', expiresAt: 0 };

async function getToken() {
  if (cached.token && Date.now() < cached.expiresAt - 60_000) return cached.token;
  const { tenantId, clientId, clientSecret } = config.graph;
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    scope: 'https://graph.microsoft.com/.default',
    grant_type: 'client_credentials',
  });
  const res = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!res.ok) throw new Error(`Graph token request failed (${res.status})`);
  const json = await res.json();
  cached = { token: json.access_token, expiresAt: Date.now() + json.expires_in * 1000 };
  return cached.token;
}

function itemPath(relative) {
  const clean = String(relative).replace(/^\/+/, '');
  if (clean.includes('..')) throw new Error('Invalid path');
  const full = `${config.graph.rootFolder}/${clean}`;
  return full.split('/').map(encodeURIComponent).join('/');
}

async function graphFetch(path, init = {}) {
  const token = await getToken();
  return fetch(`https://graph.microsoft.com/v1.0${path}`, {
    ...init,
    headers: { ...(init.headers || {}), Authorization: `Bearer ${token}` },
  });
}

/** Reads a JSON file such as Configuration/meme_manifest.json. */
export async function readJson(relativePath) {
  const res = await graphFetch(`/drives/${encodeURIComponent(config.graph.driveId)}/root:/${itemPath(relativePath)}:/content`);
  if (!res.ok) throw new Error(`Could not read ${relativePath} (${res.status})`);
  return res.json();
}

/** Streams a file's bytes. Graph redirects to a pre-authenticated download URL; fetch follows it. */
export async function fetchFile(relativePath) {
  const res = await graphFetch(`/drives/${encodeURIComponent(config.graph.driveId)}/root:/${itemPath(relativePath)}:/content`);
  if (!res.ok) throw new Error(`Could not fetch file (${res.status})`);
  return res;
}
