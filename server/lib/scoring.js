/**
 * Server-side mirror of src/game/scoring/scoringSystem.ts.
 * tests/scoringParity.test.ts asserts both produce identical results.
 * If you change scoring in src/config/gameConfig.ts, change RULES here too.
 */
export const RULES = {
  bodyHit: 100,
  centerHit: 150,
  precisionBonus: 50,
  combo3Bonus: 100,
  combo5Bonus: 250,
  miss: 0,
  goldenMultiplier: 2,
};

export const TIERS = [
  { minScore: 1800, title: 'THE FALCONRISE LEGEND' },
  { minScore: 1200, title: 'THE DEADLINE DESTROYER' },
  { minScore: 700, title: 'THE TOMATO TERMINATOR' },
  { minScore: 300, title: 'THE CORPORATE SURVIVOR' },
  { minScore: 0, title: 'THE PEACEFUL EMPLOYEE' },
];

const ZONES = new Set(['head', 'center', 'body', 'miss']);
const WEAPONS = new Set(['tomato', 'egg', 'cow_dung', 'mud', 'paper_ball', 'carnival_ball', 'colour_bomb', 'sticky_notes', 'golden_tomato']);

export function achievementFor(score) {
  return (TIERS.find((t) => score >= t.minScore) ?? TIERS[TIERS.length - 1]).title;
}

/**
 * Replays a throw log. Returns null if the log is malformed or impossible
 * (e.g. a golden tomato thrown without having earned one).
 */
export function replayThrows(throws, totalThrows = 10, rules = RULES) {
  if (!Array.isArray(throws) || throws.length !== totalThrows) return null;
  let score = 0;
  let hits = 0;
  let combo = 0;
  let bestCombo = 0;
  let golden = 0;

  for (const t of throws) {
    if (!t || !ZONES.has(t.zone) || !WEAPONS.has(t.weaponId) || typeof t.precise !== 'boolean') return null;
    if (t.zone === 'miss' && t.precise) return null;
    if (t.weaponId === 'golden_tomato') {
      if (golden <= 0) return null;
      golden -= 1;
    }
    if (t.zone === 'miss') {
      combo = 0;
      continue;
    }
    combo += 1;
    hits += 1;
    bestCombo = Math.max(bestCombo, combo);
    const base = (t.zone === 'body' ? rules.bodyHit : rules.centerHit) + (t.precise ? rules.precisionBonus : 0);
    const bonus = combo === 3 ? rules.combo3Bonus : combo >= 5 && combo % 5 === 0 ? rules.combo5Bonus : 0;
    score += (base + bonus) * (t.weaponId === 'golden_tomato' ? rules.goldenMultiplier : 1);
    if (combo % 3 === 0 && golden < 1) golden += 1;
  }
  const accuracy = Math.round((hits / totalThrows) * 100);
  return { score, hits, accuracy, bestCombo };
}
