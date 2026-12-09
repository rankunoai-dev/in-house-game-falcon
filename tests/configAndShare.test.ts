import { describe, expect, it } from 'vitest';
import { ACHIEVEMENT_TIERS, CARNIVAL_CONFIG, CHARACTERS, DIFFICULTIES, ROSTER, WEAPON_ORDER, getAchievementForScore, getCharacter, trendyLinesFor, WEAPONS } from '../src/config/gameConfig';
import { EXIT_SCREEN, TRENDY_DEALS } from '../src/config/trendyDeals';
// @ts-expect-error plain JS module without types
import { replayThrows } from '../server/lib/scoring.js';
import { FALCON_DIALOGUES } from '../src/config/comedyBank';
import { buildChallengeUrl, readChallengeScore } from '../src/services/share';
import { buildIcs } from '../src/utils/calendar';
import { secureShuffle } from '../src/utils/random';

describe('configuration', () => {
  it('has the five default targets with exact names', () => {
    expect(CHARACTERS.map((c) => c.name)).toEqual(['Saurav', 'Prakhar', 'Paramdeep', 'Rajat', 'Gandhi']);
  });

  it('defaults to Corporate Survivor and 10 throws', () => {
    expect(CARNIVAL_CONFIG.defaultDifficulty).toBe('corporate');
    expect(CARNIVAL_CONFIG.throwsPerRound).toBe(10);
  });

  it('does not invent stall location, prizes or timings (charges were given by the organisers)', () => {
    expect(CARNIVAL_CONFIG.stallLocation).toBe('');
    expect(CARNIVAL_CONFIG.participationCharges).toContain('₹100');
    expect(CARNIVAL_CONFIG.prizeInfo).toBe('');
    expect(CARNIVAL_CONFIG.eventTimings).toBe('');
  });

  it('maps scores to the achievement tiers from the brief', () => {
    expect(getAchievementForScore(0).title).toBe('THE PEACEFUL EMPLOYEE');
    expect(getAchievementForScore(299).title).toBe('THE PEACEFUL EMPLOYEE');
    expect(getAchievementForScore(300).title).toBe('THE CORPORATE SURVIVOR');
    expect(getAchievementForScore(700).title).toBe('THE TOMATO TERMINATOR');
    expect(getAchievementForScore(1200).title).toBe('THE DEADLINE DESTROYER');
    expect(getAchievementForScore(1800).title).toBe('THE FALCONRISE LEGEND');
    expect(ACHIEVEMENT_TIERS.length).toBe(5);
  });

  it('includes all nine throwables, cow dung and mud included', () => {
    expect(Object.keys(WEAPONS)).toHaveLength(9);
    expect(WEAPON_ORDER).toHaveLength(9);
    expect(WEAPON_ORDER).toEqual(expect.arrayContaining(['cow_dung', 'mud']));
    expect(WEAPONS.golden_tomato.unlockCombo).toBe(3);
  });

  it('wallet: ₹100 at ₹10 per shot gives exactly the throws per round', () => {
    const w = CARNIVAL_CONFIG.wallet;
    expect(w.startingBalance).toBe(100);
    expect(w.costPerShot).toBe(10);
    expect(w.startingBalance / w.costPerShot).toBe(CARNIVAL_CONFIG.throwsPerRound);
  });

  it('default difficulty is easy to hit: low dodge chance, generous hitbox', () => {
    const d = DIFFICULTIES[CARNIVAL_CONFIG.defaultDifficulty];
    expect(d.dodgeChance).toBeLessThanOrEqual(0.15);
    expect(d.maxConsecutiveDodges).toBe(1);
    expect(d.hitboxScale).toBeGreaterThanOrEqual(1.25);
  });

  it('server accepts rounds thrown with the new props', () => {
    const throws = [...Array(9)].map(() => ({ zone: 'body', precise: false, weaponId: 'cow_dung' }));
    throws.push({ zone: 'center', precise: true, weaponId: 'mud' });
    expect(replayThrows(throws, 10)).not.toBeNull();
  });

  it('has dialogue in all three languages', () => {
    for (const lang of ['hinglish', 'english', 'hindi'] as const) {
      expect(FALCON_DIALOGUES[lang].hit.length).toBeGreaterThan(0);
      expect(FALCON_DIALOGUES[lang].miss.length).toBeGreaterThan(0);
    }
  });
});

describe('sharing', () => {
  it('challenge links carry only the score', () => {
    const url = new URL(buildChallengeUrl(1450, 'https://example.com/bhad-ass/?target=saurav#x'));
    expect([...url.searchParams.keys()]).toEqual(['challenge']);
    expect(url.searchParams.get('challenge')).toBe('1450');
    expect(url.hash).toBe('');
  });

  it('reads only sane challenge scores', () => {
    expect(readChallengeScore('?challenge=1200')).toBe(1200);
    expect(readChallengeScore('?challenge=<script>')).toBeNull();
    expect(readChallengeScore('?challenge=99999999')).toBeNull();
    expect(readChallengeScore('')).toBeNull();
  });

  it('calendar invite is an all-day event on 12 Dec 2026 with no invented time or location', () => {
    const ics = buildIcs();
    expect(ics).toContain('DTSTART;VALUE=DATE:20261212');
    expect(ics).toContain('DTEND;VALUE=DATE:20261213');
    expect(ics).not.toContain('LOCATION:');
  });
});

describe('chit randomness', () => {
  it('produces every character in every position over many shuffles', () => {
    const names = CHARACTERS.map((c) => c.id);
    const seen = names.map(() => new Set<string>());
    for (let i = 0; i < 2000; i++) secureShuffle(names).forEach((n, pos) => seen[pos].add(n));
    seen.forEach((s) => expect(s.size).toBe(5));
  });
});

describe('default face photos', () => {
  it('Prakhar, Saurav, Rajat and Paramdeep use their photo; the file exists', async () => {
    const { existsSync } = await import('node:fs');
    for (const id of ['prakhar', 'saurav', 'rajat', 'paramdeep']) {
      const c = CHARACTERS.find((x) => x.id === id)!;
      expect(c.facePhoto).toBe(`faces/${id}.png`);
      expect(existsSync(`public/${c.facePhoto}`)).toBe(true);
    }
    expect(CHARACTERS.find((x) => x.id === 'anubhav')!.facePhoto).toBeUndefined();
  });

  it('Trendy Deal photos exist and reach the roster (Animesh included)', async () => {
    const { existsSync } = await import('node:fs');
    for (const d of TRENDY_DEALS.filter((x) => x.facePhoto)) {
      expect(existsSync(`public/${d.facePhoto}`), d.name).toBe(true);
      expect(ROSTER.find((c) => c.name === d.name)!.facePhoto).toBe(d.facePhoto);
    }
    expect(TRENDY_DEALS.filter((x) => x.facePhoto).map((x) => x.name)).toEqual(
      expect.arrayContaining(['Prithviraj', 'Prashant', 'Anurag Joshi', 'Harket', 'Animesh', 'Anubhav Aggarwal'])
    );
    const animesh = ROSTER.find((c) => c.name === 'Animesh')!;
    expect(trendyLinesFor(animesh.id)).toEqual(['Meowww....aage smjh jaao']);
  });
});

describe('trendy deals', () => {
  it('every default target has a catchphrase', () => {
    for (const c of CHARACTERS) expect(trendyLinesFor(c.id).length).toBeGreaterThan(0);
  });

  it('every Trendy Deal person is selectable, with their line', () => {
    expect(ROSTER.length).toBe(CHARACTERS.length + TRENDY_DEALS.filter((d) => !d.characterId).length);
    for (const d of TRENDY_DEALS.filter((x) => !x.characterId)) {
      const profile = ROSTER.find((c) => c.name === d.name);
      expect(profile, d.name).toBeTruthy();
      expect(getCharacter(profile!.id).name).toBe(d.name);
      expect(trendyLinesFor(profile!.id)).toEqual(d.lines);
    }
  });

  it('roster ids are unique', () => {
    const ids = ROSTER.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('keeps the requested lines', () => {
    const line = (name: string) => trendyLinesFor(ROSTER.find((c) => c.name === name)!.id)[0];
    expect(line('Prithviraj')).toBe('Tu March mein Mil');
    expect(line('Saurav')).toBe('Miracle Miracle');
    expect(line('Naeem Gari')).toBe('You can find me on CLAUDE');
    expect(EXIT_SCREEN.headline).toBe('Jaao Khud ki bhi Marketing Kr lo Hmaara to ho gya');
    expect(Object.keys(EXIT_SCREEN)).toEqual(['headline']);
  });
});
