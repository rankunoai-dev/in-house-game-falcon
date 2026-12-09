import { describe, expect, it } from 'vitest';
import { DIFFICULTIES } from '../src/config/gameConfig';
import { DodgeInput, MAX_DODGE_CHANCE, decideDodge, dodgeChanceFor, roundPhase } from '../src/game/systems/TargetBrain';

const base = (o: Partial<DodgeInput> = {}): DodgeInput => ({
  willHit: true,
  predictedZone: 'center',
  throwIndex: 5,
  totalThrows: 10,
  consecutiveDodges: 0,
  consecutiveMisses: 0,
  difficulty: DIFFICULTIES.monday,
  targetX: 500,
  boundsMin: 300,
  boundsMax: 900,
  rng: () => 0, // always "succeeds" every random roll
  ...o,
});

describe('target brain', () => {
  it('splits the round into early, middle and final phases', () => {
    expect(roundPhase(0, 10)).toBe('early');
    expect(roundPhase(5, 10)).toBe('middle');
    expect(roundPhase(9, 10)).toBe('final');
  });

  it('dodges get more likely later in the round, but stay capped', () => {
    const d = DIFFICULTIES.corporate;
    const early = dodgeChanceFor({ difficulty: d, throwIndex: 0, totalThrows: 10 });
    const late = dodgeChanceFor({ difficulty: d, throwIndex: 9, totalThrows: 10 });
    expect(late).toBeGreaterThan(early);
    for (const diff of Object.values(DIFFICULTIES)) {
      expect(dodgeChanceFor({ difficulty: diff, throwIndex: 9, totalThrows: 10 })).toBeLessThanOrEqual(MAX_DODGE_CHANCE);
    }
  });

  it('never dodges more than maxConsecutiveDodges in a row', () => {
    const d = DIFFICULTIES.monday;
    expect(decideDodge(base({ consecutiveDodges: d.maxConsecutiveDodges })).dodge).toBeNull();
  });

  it('pity rule: after 2 straight misses the next throw is not dodged', () => {
    expect(decideDodge(base({ consecutiveMisses: 2 })).dodge).toBeNull();
  });

  it('does not dodge throws that would miss anyway', () => {
    expect(decideDodge(base({ willHit: false })).dodge).toBeNull();
  });

  it('ducks head shots and dodges towards open space', () => {
    // rng below the (deliberately low) default dodge chance, so a dodge happens
    expect(decideDodge(base({ predictedZone: 'head', throwIndex: 5, rng: () => 0.05 })).dodge).toBe('duck');
    const towardsRight = decideDodge(base({ predictedZone: 'center', targetX: 320, rng: () => 0.05 }));
    expect(towardsRight.dodge).toBe('dodge_right');
  });

  it('is always hittable: over many random rounds the target is never dodge-proof', () => {
    let hittable = 0;
    let seed = 7;
    const rng = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    let dodges = 0;
    let misses = 0;
    for (let i = 0; i < 1000; i++) {
      const r = decideDodge(base({ rng, throwIndex: i % 10, consecutiveDodges: dodges, consecutiveMisses: misses }));
      if (r.dodge) {
        dodges++;
        misses++;
      } else {
        hittable++;
        dodges = 0;
        misses = 0;
      }
    }
    expect(hittable / 1000).toBeGreaterThan(0.4);
  });
});
