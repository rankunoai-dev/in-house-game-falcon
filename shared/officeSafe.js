/**
 * Shared by the game (src/config/customTarget.ts) and the server (server/routes/busters.js).
 * Plain JavaScript so Node can run it without a build step.
 */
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
const LEET = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's' };

function words(text) {
  const plain = text
    .toLowerCase()
    .replace(/[01345@$7]/g, (c) => LEET[c] ?? c)
    .split(/[^\p{L}]+/u)
    .filter(Boolean);
  // Each word as typed and with repeated letters squashed ("fuuuck" -> "fuck").
  return plain.flatMap((w) => [w, w.replace(/(.)\1+/g, '$1')]);
}

/** True when the text has no blocked word (also checks with letters squashed, e.g. "fuuuck"). */
export function isOfficeSafe(text) {
  return !words(text).some((w) => BLOCKED_SET.has(w) || BLOCKED_PREFIXES.some((b) => w.startsWith(b)));
}

