import { afterEach, describe, expect, it } from 'vitest';
import { CUSTOM_ID, buildCustomTarget, isOfficeSafe, setCommunityBusters, setCustomTarget } from '../src/config/customTarget';
import { getCharacter, trendyLinesFor } from '../src/config/gameConfig';

afterEach(() => {
  setCustomTarget(null);
  setCommunityBusters([]);
});

describe('Stress Buster custom target', () => {
  it('builds a target from a name and anger words', () => {
    const r = buildCustomTarget('  Monday   Morning ', ['Deadline kal thi?', '', '  Ek aur meeting  ', 'extra line ignored']);
    expect(r).toEqual({ ok: true, target: { name: 'Monday Morning', lines: ['Deadline kal thi?', 'Ek aur meeting', 'extra line ignored'] } });
  });

  it('needs a name and at least one line', () => {
    expect(buildCustomTarget('A', ['hi']).ok).toBe(false);
    expect(buildCustomTarget('Boss', ['', ' ']).ok).toBe(false);
  });

  it('keeps it office-safe', () => {
    expect(isOfficeSafe('Reply all mat karo!')).toBe(true);
    expect(isOfficeSafe('Chutney wala sandwich')).toBe(true);
    expect(isOfficeSafe('what the fuuuck')).toBe(false);
    expect(isOfficeSafe('sh1t')).toBe(false);
    expect(isOfficeSafe('gaandu')).toBe(false);
    expect(buildCustomTarget('Boss', ['tu chutiya hai']).ok).toBe(false);
  });

  it('shows up in the roster and says the anger words on a hit', () => {
    expect(getCharacter(CUSTOM_ID).id).not.toBe(CUSTOM_ID); // nothing set yet: falls back
    setCustomTarget({ name: 'Monday Morning', lines: ['Phir se?'] });
    expect(getCharacter(CUSTOM_ID)).toMatchObject({ id: CUSTOM_ID, name: 'Monday Morning' });
    expect(trendyLinesFor(CUSTOM_ID)).toEqual(['Phir se?']);
  });

  it('resolves community busters shared by other players', () => {
    setCommunityBusters([{ id: 'buster-abc', name: 'Reply All', lines: ['Mat karo!'] }]);
    expect(getCharacter('buster-abc')).toMatchObject({ id: 'buster-abc', name: 'Reply All' });
    expect(trendyLinesFor('buster-abc')).toEqual(['Mat karo!']);
    expect(trendyLinesFor('buster-gone')).toEqual([]);
  });
});
