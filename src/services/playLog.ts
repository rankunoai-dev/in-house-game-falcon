import type { CustomTarget } from '../config/customTarget';
import { GameResultSummary } from '../types/game';

/**
 * Sends each play to the server's play log, for the organiser's admin panel.
 * Fire-and-forget: if there is no backend (static hosting), nothing happens
 * and the game is unaffected.
 */
const apiBase = (import.meta.env?.VITE_API_BASE_URL as string | undefined) ?? '';

export async function startPlay(playerName: string, target: string, difficulty: string, custom?: CustomTarget | null): Promise<string | null> {
  try {
    const res = await fetch(`${apiBase}/api/plays/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerName, target, difficulty, custom: custom ? { name: custom.name, words: custom.lines } : undefined }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { id?: string };
    return data.id ?? null;
  } catch {
    return null;
  }
}

export function finishPlay(id: string | null, s: GameResultSummary, custom?: CustomTarget | null) {
  if (!id) return;
  fetch(`${apiBase}/api/plays/${encodeURIComponent(id)}/finish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      score: s.score,
      hits: s.hits,
      totalThrows: s.totalThrows,
      accuracy: s.accuracy,
      durationMs: s.durationMs,
      targetHits: s.targetHits ?? {},
      targetsFaced: s.targetsFaced ?? [],
      // A Stress Buster made mid-round (after a hit) is only known at the end.
      custom: custom && s.targetsFaced?.includes(custom.name) ? { name: custom.name, words: custom.lines } : undefined,
    }),
    keepalive: true,
  }).catch(() => {});
}

export interface PlayRecord {
  id: string;
  playerName: string;
  target: string;
  difficulty: string;
  startedAt: string;
  finishedAt?: string;
  status: 'playing' | 'finished' | 'abandoned';
  score?: number;
  hits?: number;
  totalThrows?: number;
  accuracy?: number;
  durationMs?: number;
  /** Set when the player made their own Stress Buster target. */
  custom?: { name: string; words: string[] };
  targetHits?: Record<string, number>;
  targetsFaced?: string[];
}

export interface TargetStat {
  name: string;
  hits: number;
  /** Rounds in which this person was in the hot seat. */
  picks: number;
  attackers: number;
  custom: boolean;
}

export interface Rivalry {
  player: string;
  target: string;
  hits: number;
  rounds: number;
}

export interface PlayStats {
  totalPlays: number;
  playingNow: number;
  uniquePlayers: number;
  finished: number;
  gameOvers: number;
  topScore: number;
  shotsTaken: number;
  customTargets: number;
  mostTargeted: TargetStat[];
  rivalries: Rivalry[];
}

export async function fetchAdminPlays(password: string): Promise<{ ok: true; plays: PlayRecord[]; stats: PlayStats } | { ok: false; error: string }> {
  try {
    const res = await fetch(`${apiBase}/api/admin/plays`, { headers: { 'x-admin-password': password }, cache: 'no-store' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: (data as { error?: string }).error ?? `Server error ${res.status}` };
    return { ok: true, ...(data as { plays: PlayRecord[]; stats: PlayStats }) };
  } catch {
    return { ok: false, error: 'Server not reachable. The admin panel needs the backend (e.g. the Railway deployment).' };
  }
}
