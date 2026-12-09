import { CARNIVAL_CONFIG } from '../config/gameConfig';
import { GameResultSummary, LeaderboardEntry } from '../types/game';

/**
 * Two modes, never mixed up:
 *  - Local (default): personal bests stored on THIS device only, labelled as such.
 *  - Shared: only when the backend is enabled. The server issues a signed session
 *    at round start and re-validates the throw log before accepting a score.
 *
 * Neither mode ever records who was targeted or which mask was used.
 */
const LOCAL_KEY = 'falconrise_bhadass_local_scores';
const NICK_KEY = 'falconrise_bhadass_nickname';

export function sanitizeNickname(raw: string): string {
  return raw
    .replace(/[^\p{L}\p{N} _.\-!]/gu, '')
    .trim()
    .slice(0, 18);
}

export function loadNickname(): string {
  try {
    return localStorage.getItem(NICK_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveNickname(n: string) {
  try {
    localStorage.setItem(NICK_KEY, sanitizeNickname(n));
  } catch {
    /* ignore */
  }
}

export function loadLocalScores(): LeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    const list = raw ? (JSON.parse(raw) as LeaderboardEntry[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function personalBest(): LeaderboardEntry | null {
  const list = loadLocalScores();
  return list.length ? list[0] : null;
}

/** Saves the round locally. Returns whether it is a new personal best. */
export function recordLocalScore(summary: GameResultSummary, nickname: string): { isBest: boolean; list: LeaderboardEntry[] } {
  const prevBest = personalBest();
  const entry: LeaderboardEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    nickname: sanitizeNickname(nickname) || 'You',
    score: summary.score,
    accuracy: summary.accuracy,
    achievementTitle: summary.achievement.title,
    date: summary.timestamp,
  };
  const list = [...loadLocalScores(), entry].sort((a, b) => b.score - a.score).slice(0, 10);
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
  return { isBest: !prevBest || summary.score > prevBest.score, list };
}

// ---------------------------------------------------------------- shared (backend)
const apiBase = (import.meta.env?.VITE_API_BASE_URL as string | undefined) ?? '';

export interface RoundSession {
  token: string;
}

export async function startRoundSession(difficulty: string): Promise<RoundSession | null> {
  if (!CARNIVAL_CONFIG.sharedLeaderboardEnabled) return null;
  try {
    const res = await fetch(`${apiBase}/api/session/start`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ difficulty }),
    });
    if (!res.ok) return null;
    return (await res.json()) as RoundSession;
  } catch {
    return null;
  }
}

export async function submitSharedScore(session: RoundSession, summary: GameResultSummary, nickname: string): Promise<{ ok: boolean; reason?: string }> {
  try {
    const res = await fetch(`${apiBase}/api/leaderboard`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: session.token,
        nickname: sanitizeNickname(nickname),
        score: summary.score,
        accuracy: summary.accuracy,
        // Throw outcomes only: zone, precision, prop. No target or mask information.
        throws: summary.throws.map((t) => ({ zone: t.zone, precise: t.precise, weaponId: t.weaponId })),
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    return res.ok ? { ok: true } : { ok: false, reason: data.error ?? `HTTP ${res.status}` };
  } catch {
    return { ok: false, reason: 'Leaderboard unreachable' };
  }
}

export async function fetchSharedLeaderboard(): Promise<LeaderboardEntry[] | null> {
  if (!CARNIVAL_CONFIG.sharedLeaderboardEnabled) return null;
  try {
    const res = await fetch(`${apiBase}/api/leaderboard`, { credentials: 'include' });
    if (!res.ok) return null;
    const data = (await res.json()) as { entries?: LeaderboardEntry[] };
    return data.entries ?? [];
  } catch {
    return null;
  }
}
