/**
 * ============================================================================
 *  BHAD-ASS! — MAIN CONFIGURATION FILE
 *  Edit this file to change carnival details, names, scoring and difficulty.
 *  See README.md → "Changing carnival details" for a guided walkthrough.
 * ============================================================================
 */
import {
  AchievementTier,
  CharacterProfile,
  DifficultyConfig,
  DifficultyId,
  HairStyle,
  WeaponDefinition,
  WeaponId,
} from '../types/game';
import { BUSTER_PREFIX, CUSTOM_ID, SharedBuster, findCommunityBuster, getCustomTarget } from './customTarget';
import { TRENDY_DEALS, TrendyDeal } from './trendyDeals';

const env = import.meta.env ?? {};

export const CARNIVAL_CONFIG = {
  gameName: 'BHAD-ASS!',
  subtitle: 'THE ULTIMATE OFFICE STRESS BUSTER',
  presentedBy: 'TEAM FALCONRISE',
  eventName: 'RU CARNIVAL 2026',
  eventDate: '12 DECEMBER 2026',
  eventDay: 'SATURDAY',

  // ---- Live-stall details. Leave '' until confirmed: the UI hides empty fields
  // ---- instead of inventing a location, price, prize or time.
  stallLocation: '' as string,
  participationCharges: '₹100 for 10 shots (₹10 per shot)' as string,
  prizeInfo: '' as string,
  eventTimings: '' as string,
  liveGameDescription:
    'The real Bhad-Ass! is played live at the Team Falconrise stall. Pick a chit, grab your throwables and take your shot in person.',

  ctaMain: 'SEE YOU AT THE FALCONRISE STALL!',
  ctaSecondary: 'CHALLENGE YOUR COLLEAGUES',

  /** Every customer starts with this wallet; each shot costs costPerShot. */
  wallet: {
    currency: '₹',
    startingBalance: 100,
    costPerShot: 10,
  },
  /** = startingBalance / costPerShot. The server's THROWS_PER_ROUND must match. */
  throwsPerRound: 10,
  /** After each hit the customer may pick a new target. If they don't choose
   *  within this many seconds, a random one of the five defaults is picked. */
  chooseTargetSeconds: 8,
  /** How long the Trendy Deal quote stays on screen after a hit (ms). */
  trendyQuoteMs: 5500,
  /** How long the full-screen GAME OVER shows before the results (ms). */
  gameOverScreenMs: 3500,
  defaultDifficulty: 'corporate' as DifficultyId,

  /** Public URL of the game, used on the result card and share links. */
  shareUrl:
    (env.VITE_PUBLIC_GAME_URL as string | undefined) ||
    (typeof window !== 'undefined' ? window.location.origin + window.location.pathname : ''),

  /** Shared leaderboard needs the backend. Without it, only a personal best on this device is shown. */
  sharedLeaderboardEnabled: env.VITE_ENABLE_BACKEND === 'true',

  scoring: {
    bodyHit: 100,
    centerHit: 150,
    precisionBonus: 50,
    combo3Bonus: 100,
    combo5Bonus: 250,
    miss: 0,
    goldenMultiplier: 2,
  },

  stress: {
    perHit: 12,
    perCenterHit: 16,
  },

  /** Rare events: set enabled:false to turn any of them off. Chances are per throw. */
  rareEvents: {
    falconInterference: { enabled: true, chance: 0.1 },
    meetingAlert: { enabled: true, chance: 0.12 },
    tomatoRain: { enabled: true, chance: 0.12 },
    falconArgument: { enabled: true, chance: 0.15 },
    deadlineMode: { enabled: true, atRemaining: 3 },
    falseConfidence: { enabled: true, chance: 0.6 },
  },

  /** Max meme overlays per round, on top of per-meme cooldowns. */
  memeGlobalCooldownMs: 2600,
} as const;

export const DIFFICULTIES: Record<DifficultyId, DifficultyConfig> = {
  intern: {
    id: 'intern',
    label: 'INTERN MODE',
    caption: 'JUST GETTING STARTED.',
    moveSpeed: 60,
    dodgeChance: 0.06,
    dodgeSpeed: 110,
    reactionMs: 420,
    maxConsecutiveDodges: 1,
    aimAssistDots: 16,
    hitboxScale: 1.45,
  },
  corporate: {
    id: 'corporate',
    label: 'CORPORATE SURVIVOR',
    caption: 'YOU HAVE SURVIVED ENOUGH MEETINGS.',
    moveSpeed: 85,
    dodgeChance: 0.14,
    dodgeSpeed: 130,
    reactionMs: 340,
    maxConsecutiveDodges: 1,
    aimAssistDots: 16,
    hitboxScale: 1.3,
  },
  monday: {
    id: 'monday',
    label: 'MONDAY MORNING MODE',
    caption: 'NO MERCY. ONLY TOMATOES.',
    moveSpeed: 130,
    dodgeChance: 0.3,
    dodgeSpeed: 160,
    reactionMs: 220,
    maxConsecutiveDodges: 2,
    aimAssistDots: 11,
    hitboxScale: 1.1,
  },
};

/**
 * The five default targets. Names are displayed exactly as written.
 * (The 'anubhav' id is kept for saved data; the name shown is Gandhi.)
 * facePhoto: round photo in public/faces/, used as the face everywhere by default.
 * Only use photos of people who have agreed to be in the game.
 * Outfits and idle behaviours are fictional comedy roles, not depictions of anyone.
 */
export const CHARACTERS: CharacterProfile[] = [
  {
    id: 'saurav',
    facePhoto: 'faces/saurav.png',
    name: 'Saurav',
    outfit: 'jacket',
    jacketColor: '#2563EB',
    accentColor: '#BFDBFE',
    skinTone: '#E9B48C',
    hairColor: '#1F2937',
    hairStyle: 'spiky',
    idleTagline: 'Looks confident. Is secretly checking the exit.',
    bio: 'Claims to dodge any Monday escalation.',
  },
  {
    id: 'prakhar',
    facePhoto: 'faces/prakhar.png',
    name: 'Prakhar',
    outfit: 'hoodie',
    jacketColor: '#F97316',
    accentColor: '#FED7AA',
    skinTone: '#DDA27A',
    hairColor: '#111827',
    hairStyle: 'swoop',
    idleTagline: 'Victory dance before throw #1.',
    bio: '100% confidence, 0% helmet.',
  },
  {
    id: 'paramdeep',
    facePhoto: 'faces/paramdeep.png',
    name: 'Paramdeep',
    outfit: 'jacket',
    jacketColor: '#7C3AED',
    accentColor: '#DDD6FE',
    skinTone: '#E4AE88',
    hairColor: '#1F2937',
    hairStyle: 'curly',
    idleTagline: 'Scanning for surprise follow-ups.',
    bio: 'Always one step from ducking behind the counter.',
  },
  {
    id: 'rajat',
    facePhoto: 'faces/rajat.png',
    name: 'Rajat',
    outfit: 'hoodie',
    jacketColor: '#EAB308',
    accentColor: '#FEF08A',
    skinTone: '#D99F76',
    hairColor: '#27272A',
    hairStyle: 'glasses',
    idleTagline: 'Calculating tomato trajectories. Then panicking.',
    bio: 'Overthinks the physics, still panics.',
  },
  {
    id: 'anubhav',
    name: 'Gandhi',
    outfit: 'jacket',
    jacketColor: '#10B981',
    accentColor: '#A7F3D0',
    skinTone: '#E7B28B',
    hairColor: '#1C1917',
    hairStyle: 'beanie',
    idleTagline: 'Sipping cartoon coffee mid-chaos.',
    bio: 'Unbothered until the sticky notes fly.',
  },
];

// ---- Trendy Deals roster ------------------------------------------------------
// Everyone in src/config/trendyDeals.ts without a characterId gets a generated
// cartoon look, so adding a person there is all it takes.
const GEN_JACKETS = ['#0EA5E9', '#DB2777', '#65A30D', '#DC2626', '#4F46E5', '#0D9488', '#C2410C', '#9333EA', '#CA8A04', '#475569'];
const GEN_SKIN = ['#E9B48C', '#DDA27A', '#E4AE88', '#D99F76', '#E7B28B', '#C98E66', '#F0C29E'];
const GEN_HAIR = ['#1F2937', '#111827', '#27272A', '#1C1917', '#3F2A1E', '#4B5563'];
const GEN_STYLES: HairStyle[] = ['spiky', 'swoop', 'curly', 'glasses', 'beanie'];

function hashName(name: string): number {
  let h = 2166136261;
  for (const ch of name) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619);
  return h >>> 0;
}

export function dealId(name: string): string {
  return 'deal-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function profileFromDeal(d: TrendyDeal): CharacterProfile {
  const h = hashName(d.name);
  const at = <T,>(list: T[], shift: number) => list[(h >>> shift) % list.length];
  const jacket = d.look?.jacketColor ?? at(GEN_JACKETS, 0);
  return {
    id: dealId(d.name),
    name: d.name,
    outfit: d.look?.outfit ?? ((h & 1) === 0 ? 'jacket' : 'hoodie'),
    jacketColor: jacket,
    accentColor: '#FFF8E7',
    skinTone: d.look?.skinTone ?? at(GEN_SKIN, 5),
    hairColor: d.look?.hairColor ?? at(GEN_HAIR, 9),
    hairStyle: d.look?.hairStyle ?? at(GEN_STYLES, 13),
    idleTagline: 'Hit to unlock the Trendy Deal!',
    bio: 'Trendy Deal',
    facePhoto: d.facePhoto,
  };
}

/** The five defaults first, then every Trendy Deal person. */
export const ROSTER: CharacterProfile[] = [
  ...CHARACTERS,
  ...TRENDY_DEALS.filter((d) => !d.characterId).map(profileFromDeal),
];

export const DEFAULT_IDS = CHARACTERS.map((c) => c.id);

/** The customer's own "Stress Buster" target, built from the name they typed. */
export function customProfile(): CharacterProfile | null {
  const t = getCustomTarget();
  if (!t) return null;
  return { ...profileFromDeal({ name: t.name, lines: t.lines }), id: CUSTOM_ID, idleTagline: 'Stress Buster mode: ON. Let it all out!', bio: 'Custom target' };
}

/** A Stress Buster another player shared: shown in the Trendy Deals list. */
export function busterProfile(b: SharedBuster): CharacterProfile {
  return { ...profileFromDeal({ name: b.name, lines: b.lines }), id: b.id, idleTagline: 'Community Stress Buster. Hit to see the anger words!', bio: 'Community Stress Buster' };
}

export function getCharacter(id: string): CharacterProfile {
  if (id === CUSTOM_ID) return customProfile() ?? CHARACTERS[0];
  if (id.startsWith(BUSTER_PREFIX)) {
    const b = findCommunityBuster(id);
    return b ? busterProfile(b) : CHARACTERS[0];
  }
  return ROSTER.find((c) => c.id === id) ?? CHARACTERS[0];
}

/** The catchphrase(s) shown when this person is hit. */
export function trendyLinesFor(id: string): string[] {
  if (id === CUSTOM_ID) return getCustomTarget()?.lines ?? [];
  if (id.startsWith(BUSTER_PREFIX)) return findCommunityBuster(id)?.lines ?? [];
  const deal = TRENDY_DEALS.find((d) => d.characterId === id || (!d.characterId && dealId(d.name) === id));
  return deal?.lines.filter((l) => l.trim().length > 0) ?? [];
}

export const WEAPON_ORDER: WeaponId[] = [
  'tomato',
  'egg',
  'cow_dung',
  'mud',
  'paper_ball',
  'carnival_ball',
  'colour_bomb',
  'sticky_notes',
  'golden_tomato',
];

export const WEAPONS: Record<WeaponId, WeaponDefinition> = {
  tomato: {
    id: 'tomato',
    name: 'Tomato',
    emoji: '🍅',
    color: '#EF4444',
    secondaryColor: '#22C55E',
    weight: 1.0,
    gravityScale: 1.0,
    speedMultiplier: 1.0,
    radius: 22,
    caption: 'TOMATO THERAPY SUCCESSFUL!',
    impactType: 'splat',
    description: 'The classic. Juicy red splat.',
  },
  egg: {
    id: 'egg',
    name: 'Egg',
    emoji: '🥚',
    color: '#FFF7E6',
    secondaryColor: '#FACC15',
    weight: 0.9,
    gravityScale: 1.12,
    speedMultiplier: 1.12,
    radius: 19,
    caption: 'ANDAAZ APNA APNA!',
    impactType: 'crack',
    description: 'Fast and heavy-dropping. Dramatic crack.',
  },
  cow_dung: {
    id: 'cow_dung',
    name: 'Cow Dung',
    emoji: '💩',
    color: '#7C4A1E',
    secondaryColor: '#A16207',
    weight: 1.1,
    gravityScale: 1.05,
    speedMultiplier: 1.0,
    radius: 23,
    caption: 'GOBAR GAS ACTIVATED!',
    impactType: 'dung',
    description: 'Desi organic delivery. Comes with a moo.',
  },
  mud: {
    id: 'mud',
    name: 'Mud',
    emoji: '🟤',
    color: '#6B4423',
    secondaryColor: '#3F2A14',
    weight: 1.05,
    gravityScale: 1.05,
    speedMultiplier: 1.0,
    radius: 22,
    caption: 'KEECHAD MEIN KAMAL!',
    impactType: 'mud',
    description: 'Wet mud ball. Big brown splat, and the cow says moo.',
  },
  paper_ball: {
    id: 'paper_ball',
    name: 'Paper Ball',
    emoji: '📄',
    color: '#F8FAFC',
    secondaryColor: '#94A3B8',
    weight: 0.6,
    gravityScale: 0.72,
    speedMultiplier: 0.88,
    radius: 20,
    caption: 'ANOTHER TASK ASSIGNED!',
    impactType: 'bounce',
    description: 'Floaty office memo. Bounces off with a pop.',
  },
  carnival_ball: {
    id: 'carnival_ball',
    name: 'Soft Ball',
    emoji: '🔴',
    color: '#EC4899',
    secondaryColor: '#FBBF24',
    weight: 0.95,
    gravityScale: 0.95,
    speedMultiplier: 1.05,
    radius: 23,
    caption: 'PERFORMANCE REVIEW COMPLETE!',
    impactType: 'bounce',
    description: 'Bouncy and big: the most forgiving hitbox.',
  },
  colour_bomb: {
    id: 'colour_bomb',
    name: 'Colour Bomb',
    emoji: '🎨',
    color: '#8B5CF6',
    secondaryColor: '#06B6D4',
    weight: 1.05,
    gravityScale: 1.02,
    speedMultiplier: 0.98,
    radius: 22,
    caption: 'HOLI CAME EARLY!',
    impactType: 'powder',
    description: 'Bursts into a harmless rainbow cloud.',
  },
  sticky_notes: {
    id: 'sticky_notes',
    name: 'Sticky Notes',
    emoji: '🗒️',
    color: '#FDE047',
    secondaryColor: '#FB7185',
    weight: 0.7,
    gravityScale: 0.8,
    speedMultiplier: 0.95,
    radius: 21,
    caption: 'YOU HAVE 5 NEW TASKS!',
    impactType: 'notes',
    description: 'Sticks ASAP and URGENT notes on the target.',
  },
  golden_tomato: {
    id: 'golden_tomato',
    name: 'Golden Tomato',
    emoji: '🌟',
    color: '#F59E0B',
    secondaryColor: '#FEF08A',
    weight: 0.9,
    gravityScale: 0.9,
    speedMultiplier: 1.1,
    radius: 24,
    caption: 'LEGENDARY OFFICE MOMENT!',
    impactType: 'confetti',
    unlockCombo: 3,
    description: 'Earned with a 3-hit combo. Double points, one use.',
  },
};

/** Thresholds are configurable: retune after real playtesting. */
export const ACHIEVEMENT_TIERS: AchievementTier[] = [
  { minScore: 1800, title: 'THE FALCONRISE LEGEND', caption: 'Legendary carnival performance unlocked.', badgeEmoji: '👑' },
  { minScore: 1200, title: 'THE DEADLINE DESTROYER', caption: 'Even urgent tasks are scared of you.', badgeEmoji: '🚀' },
  { minScore: 700, title: 'THE TOMATO TERMINATOR', caption: 'Your accuracy deserves a performance bonus.', badgeEmoji: '🎯' },
  { minScore: 300, title: 'THE CORPORATE SURVIVOR', caption: 'You have successfully survived another fictional Monday.', badgeEmoji: '☕' },
  { minScore: 0, title: 'THE PEACEFUL EMPLOYEE', caption: 'Your tomatoes are still waiting for their moment.', badgeEmoji: '🕊️' },
];

export function getAchievementForScore(score: number): AchievementTier {
  for (const tier of ACHIEVEMENT_TIERS) {
    if (score >= tier.minScore) return tier;
  }
  return ACHIEVEMENT_TIERS[ACHIEVEMENT_TIERS.length - 1];
}

/**
 * Real recordings for target hits (files in public/sounds/). Anything not
 * listed, or a file that fails to load, uses the synthesised sound instead.
 * To add one, put the file in public/sounds/ and list it here, e.g.
 *   tomato: 'sounds/splat.wav',
 * Only use sounds you have the right to use. A missing file falls back to the
 * synthesised sound.
 */
export const HIT_SOUND_FILES: Partial<Record<WeaponId, string>> = {
  egg: 'sounds/hen-cluck.wav', // public domain, see public/sounds/CREDITS.md
  mud: 'sounds/cow-moo.wav', // CC0, see public/sounds/CREDITS.md
};
