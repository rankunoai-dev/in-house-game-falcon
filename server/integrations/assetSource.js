import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config, graphConfigured } from '../config.js';
import * as graph from './graph.js';

/**
 * Abstraction over where approved assets live:
 *  - SharePoint (Microsoft Graph), using the folder layout in docs/SHAREPOINT.md
 *  - Local mock folder (server/mock), for development without credentials
 *
 * Manifests are cached briefly in memory. File bytes are streamed, never
 * written to disk, never cached server-side.
 */
const here = path.dirname(fileURLToPath(import.meta.url));
const MOCK_DIR = path.resolve(here, '../mock');
const CACHE_MS = 5 * 60 * 1000;

const cache = new Map();

async function cached(key, loader) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;
  const value = await loader();
  cache.set(key, { at: Date.now(), value });
  return value;
}

export function sourceMode() {
  return config.assetMode === 'sharepoint' && graphConfigured() ? 'sharepoint' : 'local';
}

async function readManifest(relative) {
  if (sourceMode() === 'sharepoint') return graph.readJson(relative);
  const raw = await fs.readFile(path.join(MOCK_DIR, relative), 'utf8');
  return JSON.parse(raw);
}

/** Only consented, enabled masks ever leave this function. */
export async function getApprovedMasks() {
  return cached('masks', async () => {
    const manifest = await readManifest('Configuration/mask_manifest.json');
    return (manifest.masks || []).filter((m) => m && m.enabled === true && m.consentStatus === 'approved' && m.assetId && m.displayName && m.photoPath);
  });
}

export async function getApprovedMemes() {
  return cached('memes', async () => {
    const manifest = await readManifest('Configuration/meme_manifest.json');
    return (manifest.memes || []).filter((m) => m && m.enabled === true && m.approved === true && m.id && m.file);
  });
}

const MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
};

export function mimeFor(file) {
  return MIME[path.extname(file).toLowerCase()] || null;
}

/** Returns { stream: ReadableStream|Buffer, type } for an approved relative path. */
export async function openFile(relative) {
  const type = mimeFor(relative);
  if (!type) throw new Error('Unsupported file type');
  if (sourceMode() === 'sharepoint') {
    const res = await graph.fetchFile(relative);
    return { body: res.body, type };
  }
  const full = path.resolve(MOCK_DIR, relative);
  if (!full.startsWith(MOCK_DIR + path.sep)) throw new Error('Invalid path');
  return { body: await fs.readFile(full), type };
}

export function clearCache() {
  cache.clear();
}
