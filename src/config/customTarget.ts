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

// Office-safe check: common abuses in English and Hinglish. Whole words only,
// after squashing repeated letters and common look-alike symbols.
const BLOCKED = [
  'fuck', 'fuk', 'fck', 'shit', 'bitch', 'bastard', 'asshole', 'dick', 'cunt', 'whore', 'slut', 'pussy', 'porn', 'sex', 'rape', 'nude',
  'chutiya', 'chutiye', 'chutia', 'chut', 'bhosdi', 'bhosdike', 'bhosda', 'madarchod', 'mc', 'bc', 'behenchod', 'bhenchod', 'benchod',
  'gaand', 'gand', 'gandu', 'lund', 'lauda', 'lawda', 'loda', 'randi', 'harami', 'kutta', 'kutti', 'kamina', 'kamine', 'saala', 'saali', 'tatti',
];
const BLOCKED_SET = new Set(BLOCKED);
// Also caught as the start of a longer word ("fucking", "bhosdiwala"…).
const BLOCKED_PREFIXES = ['fuck', 'shit', 'bitch', 'asshol', 'chutiy', 'bhosd', 'madarch', 'behench', 'bhench', 'benchod', 'gandu', 'lauda', 'lawda', 'randi', 'harami'];
const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's' };

function words(text: string): string[] {
  const plain = text
    .toLowerCase()
    .replace(/[01345@$7]/g, (c) => LEET[c] ?? c)
    .split(/[^\p{L}]+/u)
    .filter(Boolean);
  // Each word as typed and with repeated letters squashed ("fuuuck" -> "fuck").
  return plain.flatMap((w) => [w, w.replace(/(.)\1+/g, '$1')]);
}

/** True when the text has no blocked word (also checks with letters squashed, e.g. "fuuuck"). */
export function isOfficeSafe(text: string): boolean {
  return !words(text).some((w) => BLOCKED_SET.has(w) || BLOCKED_PREFIXES.some((b) => w.startsWith(b)));
}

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
export function buildCustomTarget(name: string, rawLines: string[]): { ok: true; target: CustomTarget } | { ok: false; error: string } {
  const n = cleanCustomName(name);
  if (n.length < 2) return { ok: false, error: 'Enter a name (at least 2 letters).' };
  const lines = rawLines.map(cleanAngerLine).filter(Boolean).slice(0, CUSTOM_LINES_MAX);
  if (lines.length === 0) return { ok: false, error: 'Add at least one line of anger words.' };
  if (!isOfficeSafe(n) || !lines.every(isOfficeSafe)) return { ok: false, error: 'Keep it office-safe! No gaali, please. 😇' };
  return { ok: true, target: { name: n, lines } };
}
