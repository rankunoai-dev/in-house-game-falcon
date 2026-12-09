import { DifficultyConfig } from '../../types/game';

/**
 * Pure decision logic for the target's dodging behaviour.
 * Kept free of Phaser so fairness rules are unit-tested (tests/targetBrain.test.ts).
 *
 * Fairness guarantees:
 *  - Never dodges more than `maxConsecutiveDodges` throws in a row.
 *  - After 2 straight misses, the next throw is never dodged (pity rule).
 *  - Dodge probability is capped at 65% even in the final phase.
 */

export type RoundPhase = 'early' | 'middle' | 'final';
export type DodgeType = 'dodge_left' | 'dodge_right' | 'duck' | 'jump';

export function roundPhase(throwIndex: number, totalThrows: number): RoundPhase {
  const ratio = throwIndex / Math.max(1, totalThrows);
  if (ratio < 0.3) return 'early';
  if (ratio < 0.7) return 'middle';
  return 'final';
}

export const PHASE_FACTORS: Record<RoundPhase, { dodge: number; speed: number; reaction: number }> = {
  early: { dodge: 0.45, speed: 0.75, reaction: 1.35 },
  middle: { dodge: 1.0, speed: 1.0, reaction: 1.0 },
  final: { dodge: 1.3, speed: 1.3, reaction: 0.8 },
};

export const MAX_DODGE_CHANCE = 0.65;
export const PITY_MISSES = 2;

export interface DodgeInput {
  willHit: boolean;
  predictedZone: 'head' | 'center' | 'body' | 'miss';
  throwIndex: number;
  totalThrows: number;
  consecutiveDodges: number;
  consecutiveMisses: number;
  difficulty: DifficultyConfig;
  targetX: number;
  boundsMin: number;
  boundsMax: number;
  rng: () => number;
}

export interface DodgeDecision {
  dodge: DodgeType | null;
  reactionDelayMs: number;
  /** Target taunts instead of dodging when the throw is going to miss anyway. */
  smugTaunt: boolean;
}

export function dodgeChanceFor(input: Pick<DodgeInput, 'difficulty' | 'throwIndex' | 'totalThrows'>): number {
  const phase = roundPhase(input.throwIndex, input.totalThrows);
  return Math.min(MAX_DODGE_CHANCE, input.difficulty.dodgeChance * PHASE_FACTORS[phase].dodge);
}

export function decideDodge(input: DodgeInput): DodgeDecision {
  const phase = roundPhase(input.throwIndex, input.totalThrows);
  const reactionDelayMs = Math.round(input.difficulty.reactionMs * PHASE_FACTORS[phase].reaction);

  if (!input.willHit) {
    return { dodge: null, reactionDelayMs, smugTaunt: input.rng() < 0.45 };
  }
  if (input.consecutiveMisses >= PITY_MISSES) {
    return { dodge: null, reactionDelayMs, smugTaunt: false };
  }
  if (input.consecutiveDodges >= input.difficulty.maxConsecutiveDodges) {
    return { dodge: null, reactionDelayMs, smugTaunt: false };
  }
  if (input.rng() >= dodgeChanceFor(input)) {
    return { dodge: null, reactionDelayMs, smugTaunt: false };
  }

  return { dodge: chooseDodgeType(input, phase), reactionDelayMs, smugTaunt: false };
}

function chooseDodgeType(input: DodgeInput, phase: RoundPhase): DodgeType {
  const roll = input.rng();
  // Final-phase surprise duck, regardless of where the throw is heading.
  if (phase === 'final' && roll < 0.2) return 'duck';

  if (input.predictedZone === 'head') {
    return roll < 0.65 ? 'duck' : sideWithMoreRoom(input);
  }
  if (input.predictedZone === 'body' && roll < 0.25) {
    return 'jump';
  }
  return sideWithMoreRoom(input);
}

function sideWithMoreRoom(input: DodgeInput): DodgeType {
  const roomLeft = input.targetX - input.boundsMin;
  const roomRight = input.boundsMax - input.targetX;
  return roomLeft > roomRight ? 'dodge_left' : 'dodge_right';
}

/** Patrol: occasionally pause for a personality idle, occasionally flip direction. */
export interface PatrolDecision {
  pauseMs: number;
  flip: boolean;
}

export function nextPatrolDecision(rng: () => number, phase: RoundPhase): PatrolDecision {
  const pauseChance = phase === 'early' ? 0.45 : phase === 'middle' ? 0.3 : 0.18;
  const flipChance = phase === 'final' ? 0.45 : 0.25;
  return {
    pauseMs: rng() < pauseChance ? 900 + Math.round(rng() * 900) : 0,
    flip: rng() < flipChance,
  };
}
