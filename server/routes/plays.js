import crypto from 'node:crypto';
import fs from 'node:fs';
import { Router } from 'express';
import { config } from '../config.js';
import { rateLimit } from '../middleware/security.js';

/**
 * Play log for the organiser's admin panel: who played, when, which target
 * they started on, and how they did.
 *
 *  POST /api/plays/start          { playerName, target, difficulty, custom? { name, words[] } }  -> { id }
 *  POST /api/plays/:id/finish     { score, hits, totalThrows, accuracy, durationMs, targetHits {name: n}, targetsFaced [] }
 *  GET  /api/admin/plays          header "x-admin-password"            -> { plays, stats }
 *
 * stats.mostTargeted ranks everyone by hits taken (and rounds in the hot seat);
 * stats.rivalries lists who hit whom the most.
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
// Anger words: free text, but no markup characters and a hard length cap.
const cleanText = (v, max) =>
  String(v ?? '')
    .replace(/[<>{}[\]\\`\u0000-\u001f]/g, '')
    .replace(/\s+/g, ' ')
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

function customFrom(c) {
  if (!c || typeof c !== 'object') return {};
  const name = clean(c.name, 30);
  const words = (Array.isArray(c.words) ? c.words : []).slice(0, 3).map((w) => cleanText(w, 60)).filter(Boolean);
  return name.length >= 2 ? { custom: { name, words } } : {};
}

/** { name: hits } from the client, cleaned: at most 40 names. */
function hitsFrom(v) {
  const out = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const [k, n] of Object.entries(v).slice(0, 40)) {
    const name = clean(k, 30);
    const hits = int(n, 0, 100);
    if (name && hits) out[name] = (out[name] ?? 0) + hits;
  }
  return out;
}

/** Target leaderboard and who-hit-whom, from every round in the log. */
export function targetStats(list, extraCustomNames = new Set()) {
  const targets = new Map();
  const pairs = new Map();
  const customNames = new Set([...extraCustomNames, ...list.filter((p) => p.custom).map((p) => p.custom.name.toLowerCase())]);
  for (const p of list) {
    const faced = new Set([p.target, ...(p.targetsFaced ?? [])].filter(Boolean).map((n) => n.toLowerCase()));
    const display = new Map([p.target, ...(p.targetsFaced ?? []), ...Object.keys(p.targetHits ?? {})].filter(Boolean).map((n) => [n.toLowerCase(), n]));
    for (const key of new Set([...faced, ...Object.keys(p.targetHits ?? {}).map((n) => n.toLowerCase())])) {
      const t = targets.get(key) ?? { name: display.get(key), hits: 0, picks: 0, attackers: new Set(), custom: customNames.has(key) };
      if (faced.has(key)) t.picks += 1;
      targets.set(key, t);
    }
    for (const [name, hits] of Object.entries(p.targetHits ?? {})) {
      const key = name.toLowerCase();
      const t = targets.get(key);
      t.hits += hits;
      t.attackers.add(p.playerName.toLowerCase());
      const pk = `${p.playerName.toLowerCase()}→${key}`;
      const r = pairs.get(pk) ?? { player: p.playerName, target: name, hits: 0, rounds: 0 };
      r.hits += hits;
      r.rounds += 1;
      pairs.set(pk, r);
    }
  }
  const mostTargeted = [...targets.values()]
    .map((t) => ({ ...t, attackers: t.attackers.size }))
    .sort((a, b) => b.hits - a.hits || b.picks - a.picks || a.name.localeCompare(b.name))
    .slice(0, 25);
  const rivalries = [...pairs.values()].sort((a, b) => b.hits - a.hits || b.rounds - a.rounds).slice(0, 20);
  return { mostTargeted, rivalries };
}

// Set by the busters router (avoids a circular import).
let busterNamesFn = () => new Set();
export function setBusterNamesSource(fn) {
  busterNamesFn = fn;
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
    ...customFrom(req.body?.custom),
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
    targetHits: hitsFrom(b.targetHits),
    targetsFaced: (Array.isArray(b.targetsFaced) ? b.targetsFaced : []).slice(0, 40).map((n) => clean(n, 30)).filter(Boolean),
  });
  if (!entry.custom) Object.assign(entry, customFrom(b.custom));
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
    customTargets: list.filter((p) => p.custom).length,
    ...targetStats(list, busterNamesFn()),
  };
  res.json({ plays: list, stats });
});
