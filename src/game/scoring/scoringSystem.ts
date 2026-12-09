import { CARNIVAL_CONFIG } from '../../config/gameConfig';
import { HitZone, ThrowRecord, WeaponId } from '../../types/game';

/**
 * Pure, deterministic scoring. Mirrored in server/lib/scoring.js for leaderboard
 * validation; tests/scoringParity.test.ts keeps the two in sync.
 */

export interface ThrowOutcome {
  zone: HitZone;
  /** Landed close to the centre of the head or chest badge. */
  precise: boolean;
  weaponId: WeaponId;
}

export interface ScoreState {
  score: number;
  hits: number;
  misses: number;
  totalThrows: number;
  currentCombo: number;
  bestCombo: number;
  consecutiveMisses: number;
  stressLevel: number;
  goldenCharges: number;
  throws: ThrowRecord[];
}

export interface ApplyResult {
  next: ScoreState;
  pointsEarned: number;
  comboBonus: number;
  unlockedGoldenNow: boolean;
}

export type ScoringRules = typeof CARNIVAL_CONFIG.scoring;

export function createInitialScoreState(totalThrows: number = CARNIVAL_CONFIG.throwsPerRound): ScoreState {
  return {
    score: 0,
    hits: 0,
    misses: 0,
    totalThrows,
    currentCombo: 0,
    bestCombo: 0,
    consecutiveMisses: 0,
    stressLevel: 100,
    goldenCharges: 0,
    throws: [],
  };
}

export function throwsTaken(state: ScoreState): number {
  return state.hits + state.misses;
}

export function throwsRemaining(state: ScoreState): number {
  return Math.max(0, state.totalThrows - throwsTaken(state));
}

export function basePointsFor(zone: HitZone, precise: boolean, rules: ScoringRules = CARNIVAL_CONFIG.scoring): number {
  if (zone === 'miss') return rules.miss;
  const base = zone === 'body' ? rules.bodyHit : rules.centerHit;
  return base + (precise ? rules.precisionBonus : 0);
}

export function comboBonusFor(combo: number, rules: ScoringRules = CARNIVAL_CONFIG.scoring): number {
  if (combo === 3) return rules.combo3Bonus;
  if (combo >= 5 && combo % 5 === 0) return rules.combo5Bonus;
  return 0;
}

export function applyThrowOutcome(
  state: ScoreState,
  outcome: ThrowOutcome,
  rules: ScoringRules = CARNIVAL_CONFIG.scoring
): ApplyResult {
  if (throwsRemaining(state) <= 0) {
    return { next: state, pointsEarned: 0, comboBonus: 0, unlockedGoldenNow: false };
  }

  const usedGolden = outcome.weaponId === 'golden_tomato';
  // A golden tomato can only be thrown with a charge; treat an illegal one as a tomato.
  const weaponId: WeaponId = usedGolden && state.goldenCharges <= 0 ? 'tomato' : outcome.weaponId;
  const goldenAfterUse = weaponId === 'golden_tomato' ? state.goldenCharges - 1 : state.goldenCharges;

  if (outcome.zone === 'miss') {
    const record: ThrowRecord = { zone: 'miss', precise: false, weaponId, points: 0 };
    return {
      next: {
        ...state,
        misses: state.misses + 1,
        currentCombo: 0,
        consecutiveMisses: state.consecutiveMisses + 1,
        goldenCharges: goldenAfterUse,
        throws: [...state.throws, record],
      },
      pointsEarned: rules.miss,
      comboBonus: 0,
      unlockedGoldenNow: false,
    };
  }

  const nextCombo = state.currentCombo + 1;
  const comboBonus = comboBonusFor(nextCombo, rules);
  const multiplier = weaponId === 'golden_tomato' ? rules.goldenMultiplier : 1;
  const pointsEarned = (basePointsFor(outcome.zone, outcome.precise, rules) + comboBonus) * multiplier;

  // Every 3rd consecutive hit earns a golden tomato (hold at most one).
  const unlockedGoldenNow = nextCombo % 3 === 0 && goldenAfterUse < 1;
  const stressDrop =
    outcome.zone === 'body' ? CARNIVAL_CONFIG.stress.perHit : CARNIVAL_CONFIG.stress.perCenterHit;

  const record: ThrowRecord = { zone: outcome.zone, precise: outcome.precise, weaponId, points: pointsEarned };

  return {
    next: {
      ...state,
      score: state.score + pointsEarned,
      hits: state.hits + 1,
      currentCombo: nextCombo,
      bestCombo: Math.max(state.bestCombo, nextCombo),
      consecutiveMisses: 0,
      stressLevel: Math.max(0, state.stressLevel - stressDrop),
      goldenCharges: unlockedGoldenNow ? goldenAfterUse + 1 : goldenAfterUse,
      throws: [...state.throws, record],
    },
    pointsEarned,
    comboBonus,
    unlockedGoldenNow,
  };
}

export function computeAccuracy(hits: number, misses: number): number {
  const attempts = hits + misses;
  if (attempts === 0) return 0;
  return Math.round((hits / attempts) * 100);
}
