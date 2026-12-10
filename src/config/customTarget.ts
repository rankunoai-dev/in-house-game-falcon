/**
 * "Stress Buster" custom target: the customer types a name and their anger
 * words; the words pop up every time that target is hit.
 *
 * One custom target per customer, kept in memory only and cleared on
 * "Next customer". The words are checked to keep things office-safe.
 */
export const CUSTOM_ID = 'custom';
export const CUSTOM_NAME_MAX = 20;
export const CUSTOM_WORDS_MAX = 60;
export const CUSTOM_LINES_MAX = 3;

export interface CustomTarget {
  name: string;
  lines: string[];
}

let current: CustomTarget | null = null;

export function getCustomTarget(): CustomTarget | null {
  return current;
}

export function setCustomTarget(t: CustomTarget | null) {
  current = t;
}

// ---- Community Stress Busters (shared by other players, from the server) ----
export const BUSTER_PREFIX = 'buster-';

export interface SharedBuster extends CustomTarget {
  /** Roster id: BUSTER_PREFIX + the server's id. */
  id: string;
}

let community: SharedBuster[] = [];
const listeners = new Set<() => void>();

export function getCommunityBusters(): SharedBuster[] {
  return community;
}

export function setCommunityBusters(list: SharedBuster[]) {
  community = list;
  listeners.forEach((l) => l());
}

/** Adds or updates one buster (after sharing) without waiting for a reload. */
export function upsertCommunityBuster(b: SharedBuster) {
  setCommunityBusters([b, ...community.filter((x) => x.id !== b.id)]);
}

export function onCommunityChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// Office-safe check, shared with the server (which checks again before sharing a Stress Buster).
export { isOfficeSafe } from '../../shared/officeSafe.js';
import { isOfficeSafe } from '../../shared/officeSafe.js';

export function cleanCustomName(raw: string): string {
  return raw
    .replace(/[^\p{L}\p{N} .\-']/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, CUSTOM_NAME_MAX);
}

export function cleanAngerLine(raw: string): string {
  return raw
    .replace(/[<>{}[\]\\`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, CUSTOM_WORDS_MAX);
}

/** Validates the form. Returns the cleaned target, or an error to show. */
export function findCommunityBuster(id: string): SharedBuster | undefined {
  return community.find((b) => b.id === id);
}

export function buildCustomTarget(name: string, rawLines: string[]): { ok: true; target: CustomTarget } | { ok: false; error: string } {
  const n = cleanCustomName(name);
  if (n.length < 2) return { ok: false, error: 'Enter a name (at least 2 letters).' };
  const lines = rawLines.map(cleanAngerLine).filter(Boolean).slice(0, CUSTOM_LINES_MAX);
  if (lines.length === 0) return { ok: false, error: 'Add at least one line of anger words.' };
  if (!isOfficeSafe(n) || !lines.every(isOfficeSafe)) return { ok: false, error: 'Keep it office-safe! No gaali, please. 😇' };
  return { ok: true, target: { name: n, lines } };
}
