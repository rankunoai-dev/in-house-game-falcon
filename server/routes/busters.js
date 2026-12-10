import crypto from 'node:crypto';
import fs from 'node:fs';
import { Router } from 'express';
import { isOfficeSafe } from '../../shared/officeSafe.js';
import { config } from '../config.js';
import { rateLimit } from '../middleware/security.js';
import { passwordMatches, setBusterNamesSource } from './plays.js';

/**
 * Community Stress Busters: custom targets players chose to share. They join
 * the Trendy Deals list for everyone.
 *
 *  GET    /api/busters                    -> { busters: [{ id, name, lines, createdAt }] }
 *  POST   /api/busters                    { name, lines[], createdBy } -> { buster }
 *  GET    /api/admin/busters              header "x-admin-password" -> { busters (with createdBy) }
 *  DELETE /api/admin/busters/:id          header "x-admin-password" -> { ok }
 *
 * Text is checked to be office-safe here as well as in the game. The same name
 * twice is one buster: new lines are added to it (up to MAX_LINES).
 * Kept in memory and, if BUSTERS_FILE (or PLAYS_FILE) is set, saved to disk.
 */
const MAX_BUSTERS = 200;
const MAX_LINES = 6;

let busters = load();
let saveTimer = null;

function load() {
  if (!config.bustersFile) return [];
  try {
    const data = JSON.parse(fs.readFileSync(config.bustersFile, 'utf8'));
    return Array.isArray(data) ? data.slice(-MAX_BUSTERS) : [];
  } catch {
    return [];
  }
}

function persist() {
  if (!config.bustersFile || saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    fs.writeFile(config.bustersFile, JSON.stringify(busters), (err) => err && console.warn('[busters] could not save:', err.message));
  }, 1000);
}

const cleanName = (v) =>
  String(v ?? '')
    .replace(/[^\p{L}\p{N} .\-']/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 20);
const cleanLine = (v) =>
  String(v ?? '')
    .replace(/[<>{}[\]\\`\u0000-\u001f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);

const publicView = ({ id, name, lines, createdAt }) => ({ id, name, lines, createdAt });

export function resetBusters() {
  busters = [];
}

/** Names of all shared busters, lower-case (the admin stats tag them). */
export function busterNames() {
  return new Set(busters.map((b) => b.name.toLowerCase()));
}

setBusterNamesSource(busterNames);

export const bustersRouter = Router();

bustersRouter.get('/busters', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ busters: busters.map(publicView).reverse() });
});

bustersRouter.post('/busters', rateLimit({ windowMs: 60_000, max: 20 }), (req, res) => {
  const name = cleanName(req.body?.name);
  const lines = (Array.isArray(req.body?.lines) ? req.body.lines : []).slice(0, 3).map(cleanLine).filter(Boolean);
  if (name.length < 2 || lines.length === 0) return res.status(400).json({ error: 'Name and at least one line required' });
  if (!isOfficeSafe(name) || !lines.every(isOfficeSafe)) return res.status(422).json({ error: 'Keep it office-safe' });
  const createdBy = cleanName(req.body?.createdBy) || 'Guest';

  const existing = busters.find((b) => b.name.toLowerCase() === name.toLowerCase());
  if (existing) {
    for (const l of lines) {
      if (!existing.lines.some((x) => x.toLowerCase() === l.toLowerCase())) existing.lines.push(l);
    }
    existing.lines = existing.lines.slice(-MAX_LINES);
    if (!existing.createdBy.includes(createdBy)) existing.createdBy = `${existing.createdBy}, ${createdBy}`.slice(0, 120);
    persist();
    return res.json({ buster: publicView(existing) });
  }

  const buster = { id: crypto.randomUUID().slice(0, 12), name, lines, createdBy, createdAt: new Date().toISOString() };
  busters.push(buster);
  if (busters.length > MAX_BUSTERS) busters = busters.slice(-MAX_BUSTERS);
  persist();
  res.status(201).json({ buster: publicView(buster) });
});

const adminLimit = rateLimit({ windowMs: 60_000, max: 30 });
function requireAdmin(req, res, next) {
  if (!config.adminPassword) return res.status(503).json({ error: 'Admin panel is off. Set ADMIN_PASSWORD on the server.' });
  if (!passwordMatches(req.get('x-admin-password'), config.adminPassword)) return res.status(401).json({ error: 'Wrong password' });
  res.set('Cache-Control', 'no-store');
  next();
}

bustersRouter.get('/admin/busters', adminLimit, requireAdmin, (_req, res) => {
  res.json({ busters: [...busters].reverse() });
});

bustersRouter.delete('/admin/busters/:id', adminLimit, requireAdmin, (req, res) => {
  const before = busters.length;
  busters = busters.filter((b) => b.id !== req.params.id);
  if (busters.length === before) return res.status(404).json({ error: 'Not found' });
  persist();
  res.json({ ok: true });
});
