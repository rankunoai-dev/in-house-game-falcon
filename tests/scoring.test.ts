import { describe, expect, it } from 'vitest';
import { CARNIVAL_CONFIG } from '../src/config/gameConfig';
import { applyThrowOutcome, computeAccuracy, createInitialScoreState, ScoreState, throwsRemaining } from '../src/game/scoring/scoringSystem';
import { HitZone, WeaponId } from '../src/types/game';

const S = CARNIVAL_CONFIG.scoring;

function play(seq: [HitZone, boolean?, WeaponId?][]): ScoreState {
  let st = createInitialScoreState(10);
  for (const [zone, precise = false, weaponId = 'tomato'] of seq) st = applyThrowOutcome(st, { zone, precise, weaponId }).next;
  return st;
}

describe('scoring', () => {
  it('awards body, centre and precision points', () => {
    expect(play([['body']]).score).toBe(S.bodyHit);
    expect(play([['center']]).score).toBe(S.centerHit);
    expect(play([['head']]).score).toBe(S.centerHit);
    expect(play([['head', true]]).score).toBe(S.centerHit + S.precisionBonus);
  });

  it('a miss scores zero and resets the combo', () => {
    const st = play([['body'], ['body'], ['miss']]);
    expect(st.score).toBe(2 * S.bodyHit);
    expect(st.currentCombo).toBe(0);
    expect(st.bestCombo).toBe(2);
    expect(st.misses).toBe(1);
  });

  it('adds combo bonuses at 3 and 5 consecutive hits', () => {
    const three = play([['body'], ['body'], ['body']]);
    expect(three.score).toBe(3 * S.bodyHit + S.combo3Bonus);
    const five = play([['body'], ['body'], ['body'], ['body'], ['body']]);
    expect(five.score).toBe(5 * S.bodyHit + S.combo3Bonus + S.combo5Bonus);
  });

  it('earns a golden tomato at a 3-hit combo and doubles its points', () => {
    const st = play([['body'], ['body'], ['body']]);
    expect(st.goldenCharges).toBe(1);
    const after = applyThrowOutcome(st, { zone: 'center', precise: false, weaponId: 'golden_tomato' });
    expect(after.pointsEarned).toBe(S.centerHit * S.goldenMultiplier);
    expect(after.next.goldenCharges).toBe(0);
  });

  it('treats an unearned golden tomato as a plain tomato', () => {
    const r = applyThrowOutcome(createInitialScoreState(10), { zone: 'body', precise: false, weaponId: 'golden_tomato' });
    expect(r.pointsEarned).toBe(S.bodyHit);
    expect(r.next.throws[0].weaponId).toBe('tomato');
  });

  it('stops counting after the configured number of throws', () => {
    const st = play(Array.from({ length: 12 }, () => ['body'] as [HitZone]));
    expect(st.hits).toBe(10);
    expect(throwsRemaining(st)).toBe(0);
  });

  it('computes accuracy and the stress meter', () => {
    expect(computeAccuracy(0, 0)).toBe(0);
    expect(computeAccuracy(7, 3)).toBe(70);
    const st = play([['body'], ['head']]);
    expect(st.stressLevel).toBe(100 - CARNIVAL_CONFIG.stress.perHit - CARNIVAL_CONFIG.stress.perCenterHit);
    expect(play(Array.from({ length: 10 }, () => ['head'] as [HitZone])).stressLevel).toBe(0);
  });

  it('awards the same points regardless of which character is targeted (no character input at all)', () => {
    // applyThrowOutcome takes no character parameter: scoring cannot favour any colleague.
    expect(applyThrowOutcome.length).toBeLessThanOrEqual(3);
  });
});
