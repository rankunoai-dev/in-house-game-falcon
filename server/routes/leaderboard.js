import crypto from 'node:crypto';
import fs from 'node:fs';
import { Router } from 'express';
import { config } from '../config.js';
import { achievementFor, replayThrows } from '../lib/scoring.js';
import { sign, verify } from '../lib/signing.js';
import { requireAuth } from '../middleware/auth.js';
import { rateLimit } from '../middleware/security.js';

/**
 * Anonymous leaderboard: nickname, score, accuracy, achievement, date.
 * Never stores who was targeted, which mask was used, or the player's identity.
 *
 * Validation (plausibility, not tamper-proof):
 *  1. A signed, single-use round session issued by the server at round start.
 *  2. A minimum real round duration.
 *  3. The throw log is replayed with the same scoring rules; the claimed score
 *     and accuracy must match exactly, and golden tomatoes must have been earned.
 * A determined cheater could still fabricate a plausible log; that is acceptable
 * for a carnival teaser and is documented in the README.
 */
const SESSION_TTL = 30 * 60;
const MAX_ENTRIES = 100;
const issued = new Map(); // sid -> issuedAt (ms)
let entries = loadEntries();

function loadEntries() {
  if (!config.leaderboardFile) return [];
  try {
    return JSON.parse(fs.readFileSync(config.leaderboardFile, 'utf8'));
  } catch {
    return [];
  }
}

function persist() {
  if (!config.leaderboardFile) return;
  fs.writeFile(config.leaderboardFile, JSON.stringify(entries), () => {});
}

setInterval(() => {
  const cutoff = Date.now() - SESSION_TTL * 1000;
  for (const [sid, at] of issued) if (at < cutoff) issued.delete(sid);
}, 60_000).unref();

export function sanitizeNickname(raw) {
  return String(raw || '')
    .replace(/[^\p{L}\p{N} _.\-!]/gu, '')
    .trim()
    .slice(0, 18);
}

export function validateSubmission(body, session, now = Date.now()) {
  if (!session || session.k !== 'round' || !issued.has(session.sid)) return 'Session invalid or already used';
  if (now - session.iat < config.minRoundMs) return 'Round too short';
  const nickname = sanitizeNickname(body.nickname);
  if (!nickname) return 'Nickname required';
  const replay = replayThrows(body.throws, config.throwsPerRound);
  if (!replay) return 'Throw log invalid';
  if (replay.score !== body.score || replay.accuracy !== body.accuracy) return 'Score does not match throws';
  return { nickname, ...replay };
}

export const leaderboardRouter = Router();

leaderboardRouter.use((_req, res, next) => (config.leaderboardEnabled ? next() : res.status(404).json({ error: 'Leaderboard disabled' })));
leaderboardRouter.use(requireAuth);

leaderboardRouter.post('/session/start', rateLimit({ windowMs: 60_000, max: 20 }), (_req, res) => {
  const sid = crypto.randomUUID();
  const iat = Date.now();
  issued.set(sid, iat);
  res.json({ token: sign({ k: 'round', sid, iat }, SESSION_TTL) });
});

leaderboardRouter.get('/leaderboard', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ entries: entries.slice(0, 20) });
});

leaderboardRouter.post('/leaderboard', rateLimit({ windowMs: 60_000, max: 10 }), (req, res) => {
  const session = verify(req.body?.token);
  const result = validateSubmission(req.body || {}, session);
  if (typeof result === 'string') return res.status(400).json({ error: result });
  issued.delete(session.sid); // single use

  const entry = {
    id: crypto.randomUUID(),
    nickname: result.nickname,
    score: result.score,
    accuracy: result.accuracy,
    achievementTitle: achievementFor(result.score),
    date: new Date().toISOString(),
  };
  entries = [...entries, entry].sort((a, b) => b.score - a.score).slice(0, MAX_ENTRIES);
  persist();
  res.status(201).json({ entry, rank: entries.findIndex((e) => e.id === entry.id) + 1 });
});

// exported for tests
export const __test = { issued };
