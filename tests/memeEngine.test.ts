import { describe, expect, it } from 'vitest';
import { DEFAULT_LOCAL_MEMES } from '../src/services/assetProvider/LocalAssetProvider';
import { MemeEngine } from '../src/services/memeEngine/memeEngine';
import { MemeAssetEntry } from '../src/types/game';

const m = (id: string, o: Partial<MemeAssetEntry> = {}): MemeAssetEntry => ({
  id,
  type: 'comic',
  title: id,
  caption: '',
  category: 'hit',
  presentation: 'popup_card',
  durationMs: 1000,
  audioEnabled: false,
  probability: 1,
  cooldownMs: 5000,
  priority: 1,
  enabled: true,
  approved: true,
  ...o,
});

describe('meme engine', () => {
  it('respects the global cooldown between memes', () => {
    const e = new MemeEngine(2000, () => 0);
    e.setMemes([m('a'), m('b')]);
    expect(e.pickMeme('hit', 10_000)).not.toBeNull();
    expect(e.pickMeme('hit', 11_000)).toBeNull();
    expect(e.pickMeme('hit', 12_500)).not.toBeNull();
  });

  it('respects per-meme cooldowns and never repeats back-to-back', () => {
    const e = new MemeEngine(0, () => 0);
    e.setMemes([m('a'), m('b')]);
    const first = e.pickMeme('hit', 1000)!;
    const second = e.pickMeme('hit', 1001)!;
    expect(second.id).not.toBe(first.id);
    expect(e.pickMeme('hit', 1002)).toBeNull(); // both on cooldown
    expect(e.pickMeme('hit', 7000)).not.toBeNull();
  });

  it('honours trigger probability', () => {
    const e = new MemeEngine(0, () => 0.99);
    e.setMemes([m('a', { probability: 0.5 })]);
    expect(e.pickMeme('hit', 1000)).toBeNull();
  });

  it('force bypasses the global cooldown and probability (golden tomato)', () => {
    const e = new MemeEngine(5000, () => 0.99);
    e.setMemes([m('h'), m('g', { category: 'golden_tomato', probability: 0.1 })]);
    e.pickMeme('hit', 1000, true);
    expect(e.pickMeme('golden_tomato', 1100, true)?.id).toBe('g');
  });

  it('ignores disabled, unapproved and broken assets', () => {
    const e = new MemeEngine(0, () => 0);
    e.setMemes([m('off', { enabled: false }), m('nope', { approved: false }), m('broken', { url: '/x.gif' })]);
    e.markBroken('/x.gif');
    expect(e.pickMeme('hit', 1000)).toBeNull();
  });

  it('built-in memes cover every category and are all approved', () => {
    const cats = new Set(DEFAULT_LOCAL_MEMES.map((x) => x.category));
    for (const c of ['hit', 'miss', 'first_hit', 'dodge', 'head_splat', 'combo', 'colour_bomb', 'last_throw', 'high_score', 'low_score', 'perfect_round', 'golden_tomato', 'game_over', 'rare_event']) {
      expect(cats.has(c as MemeAssetEntry['category'])).toBe(true);
    }
    expect(DEFAULT_LOCAL_MEMES.every((x) => x.approved && !x.url)).toBe(true);
    expect(DEFAULT_LOCAL_MEMES.filter((x) => x.presentation === 'fullscreen_flash').every((x) => x.durationMs < 2000)).toBe(true);
  });
});
