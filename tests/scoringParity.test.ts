import { describe, expect, it } from 'vitest';
import { CARNIVAL_CONFIG } from '../src/config/gameConfig';
import { applyThrowOutcome, computeAccuracy, createInitialScoreState } from '../src/game/scoring/scoringSystem';
import { HitZone, WeaponId } from '../src/types/game';
// @ts-expect-error plain JS module without types
import { RULES, replayThrows } from '../server/lib/scoring.js';

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

describe('client and server scoring agree', () => {
  it('uses identical rules', () => {
    expect(RULES).toEqual({ ...CARNIVAL_CONFIG.scoring });
  });

  it('replays 500 random rounds to the same score', () => {
    const zones: HitZone[] = ['head', 'center', 'body', 'miss'];
    const weapons: WeaponId[] = ['tomato', 'egg', 'paper_ball', 'carnival_ball', 'colour_bomb', 'sticky_notes'];
    for (let seed = 1; seed <= 500; seed++) {
      const r = rng(seed);
      let st = createInitialScoreState(10);
      for (let i = 0; i < 10; i++) {
        const zone = zones[Math.floor(r() * zones.length)];
        const weaponId: WeaponId = st.goldenCharges > 0 && r() < 0.5 ? 'golden_tomato' : weapons[Math.floor(r() * weapons.length)];
        st = applyThrowOutcome(st, { zone, precise: zone !== 'miss' && r() < 0.3, weaponId }).next;
      }
      const server = replayThrows(st.throws.map((t) => ({ zone: t.zone, precise: t.precise, weaponId: t.weaponId })), 10);
      expect(server).not.toBeNull();
      expect(server.score).toBe(st.score);
      expect(server.accuracy).toBe(computeAccuracy(st.hits, st.misses));
      expect(server.bestCombo).toBe(st.bestCombo);
    }
  });

  it('rejects impossible logs', () => {
    const ten = (o: object) => Array.from({ length: 10 }, () => ({ zone: 'body', precise: false, weaponId: 'tomato', ...o }));
    expect(replayThrows(ten({ weaponId: 'golden_tomato' }), 10)).toBeNull(); // golden never earned
    expect(replayThrows(ten({ zone: 'miss', precise: true }), 10)).toBeNull();
    expect(replayThrows(ten({ zone: 'bullseye' }), 10)).toBeNull();
    expect(replayThrows(ten({}).slice(0, 9), 10)).toBeNull();
  });
});
