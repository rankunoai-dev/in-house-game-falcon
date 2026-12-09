import crypto from 'node:crypto';
import fs from 'node:fs';
import { Router } from 'express';
import { config } from '../config.js';
import { rateLimit } from '../middleware/security.js';

/**
 * Play log for the organiser's admin panel: who played, when, which target
 * they started on, and how they did.
 *
 *  POST /api/plays/start          { playerName, target, difficulty }  -> { id }
 *  POST /api/plays/:id/finish     { score, hits, totalThrows, accuracy, durationMs }
 *  GET  /api/admin/plays          header "x-admin-password"            -> { plays, stats }
 *
 * The admin endpoint is disabled unless ADMIN_PASSWORD is set on the server.
 * Wrong passwords are rate-limited. Entries are kept in memory and, if
 * PLAYS_FILE is set (e.g. on a Railway volume), saved to that file.
 */
const MAX_PLAYS = 5000;
const STALE_MS = 15 * 60 * 1000; // a "playing" round older than this is shown as abandoned

let plays = load();
let saveTimer = null;

function load() {
  if (!config.playsFile) return [];
  try {
    const data = JSON.parse(fs.readFileSync(config.playsFile, 'utf8'));
    return Array.isArray(data) ? data.slice(-MAX_PLAYS) : [];
  } catch {
    return [];
  }
}

function persist() {
  if (!config.playsFile || saveTimer) return;
  // Batch writes: at most one save per second.
  saveTimer = setTimeout(() => {
    saveTimer = null;
    fs.writeFile(config.playsFile, JSON.stringify(plays), (err) => err && console.warn('[plays] could not save:', err.message));
  }, 1000);
}

const clean = (v, max) =>
  String(v ?? '')
    .replace(/[^\p{L}\p{N} _.\-!']/gu, '')
    .trim()
    .slice(0, max);
const int = (v, min, max) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null;
};

/** Constant-time password check. */
export function passwordMatches(given, expected) {
  if (!expected || typeof given !== 'string') return false;
  const a = crypto.createHash('sha256').update(given).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export function resetPlays() {
  plays = [];
}

export const playsRouter = Router();

const recordLimit = rateLimit({ windowMs: 60_000, max: 60 });

playsRouter.post('/plays/start', recordLimit, (req, res) => {
  const playerName = clean(req.body?.playerName, 24);
  if (playerName.length < 2) return res.status(400).json({ error: 'Name required' });
  const entry = {
    id: crypto.randomUUID(),
    playerName,
    target: clean(req.body?.target, 30),
    difficulty: clean(req.body?.difficulty, 12),
    startedAt: new Date().toISOString(),
    status: 'playing',
  };
  plays.push(entry);
  if (plays.length > MAX_PLAYS) plays = plays.slice(-MAX_PLAYS);
  persist();
  res.status(201).json({ id: entry.id });
});

playsRouter.post('/plays/:id/finish', recordLimit, (req, res) => {
  const entry = plays.find((p) => p.id === req.params.id);
  if (!entry) return res.status(404).json({ error: 'Unknown play' });
  if (entry.status === 'finished') return res.status(409).json({ error: 'Already finished' });
  const b = req.body ?? {};
  Object.assign(entry, {
    status: 'finished',
    finishedAt: new Date().toISOString(),
    score: int(b.score, 0, 100000),
    hits: int(b.hits, 0, 100),
    totalThrows: int(b.totalThrows, 0, 100),
    accuracy: int(b.accuracy, 0, 100),
    durationMs: int(b.durationMs, 0, 3_600_000),
  });
  persist();
  res.json({ ok: true });
});

// Brute-force protection: 30 requests per minute per IP (the panel itself refreshes 6×/min).
const adminLimit = rateLimit({ windowMs: 60_000, max: 30 });

playsRouter.get('/admin/plays', adminLimit, (req, res) => {
  if (!config.adminPassword) return res.status(503).json({ error: 'Admin panel is off. Set ADMIN_PASSWORD on the server.' });
  if (!passwordMatches(req.get('x-admin-password'), config.adminPassword)) return res.status(401).json({ error: 'Wrong password' });
  res.set('Cache-Control', 'no-store');
  const now = Date.now();
  const list = plays
    .map((p) => (p.status === 'playing' && now - Date.parse(p.startedAt) > STALE_MS ? { ...p, status: 'abandoned' } : p))
    .reverse();
  const finished = list.filter((p) => p.status === 'finished');
  const stats = {
    totalPlays: list.length,
    playingNow: list.filter((p) => p.status === 'playing').length,
    uniquePlayers: new Set(list.map((p) => p.playerName.toLowerCase())).size,
    finished: finished.length,
    gameOvers: finished.filter((p) => p.hits === 0).length,
    topScore: finished.reduce((m, p) => Math.max(m, p.score ?? 0), 0),
    // Rupees collected at the stall rate (₹10 per shot), for finished rounds.
    shotsTaken: finished.reduce((n, p) => n + (p.totalThrows ?? 0), 0),
  };
  res.json({ plays: list, stats });
});
