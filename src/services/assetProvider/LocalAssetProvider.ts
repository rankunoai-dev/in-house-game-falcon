import { ApprovedMaskEntry, MemeAssetEntry } from '../../types/game';
import { AssetProvider, MASK_SEARCH_MAX_RESULTS, MASK_SEARCH_MIN_CHARS } from './types';

/**
 * Built-in assets so the full game runs with zero backend.
 * Memes are original text-and-emoji comic cards (no copyrighted clips).
 * Demo masks are obviously fictional cartoon faces, used only to exercise the
 * mask flow in development; they are never real people.
 */
const meme = (m: Omit<MemeAssetEntry, 'type' | 'audioEnabled' | 'enabled' | 'approved'>): MemeAssetEntry => ({
  type: 'comic',
  audioEnabled: false,
  enabled: true,
  approved: true,
  ...m,
});

export const DEFAULT_LOCAL_MEMES: MemeAssetEntry[] = [
  meme({ id: 'hit-email', title: 'AS PER MY LAST EMAIL', caption: 'Consider that follow-up DELIVERED.', emoji: '📩', category: 'hit', presentation: 'popup_card', durationMs: 1600, probability: 0.45, cooldownMs: 6000, priority: 2 }),
  meme({ id: 'hit-reply-all', title: 'REPLY-ALL ENERGY', caption: 'Everyone in the booth got that one.', emoji: '📢', category: 'hit', presentation: 'stall_tv', durationMs: 1600, probability: 0.45, cooldownMs: 6000, priority: 2 }),
  meme({ id: 'hit-sticker', title: 'CC: YOUR MANAGER', caption: 'Visibility achieved.', emoji: '👀', category: 'hit', presentation: 'sticker', durationMs: 1300, probability: 0.4, cooldownMs: 6000, priority: 1 }),
  meme({ id: 'first-hit', title: 'FIRST TOMATO OF THE QUARTER', caption: 'Monday stress officially inaugurated.', emoji: '🍅', category: 'first_hit', presentation: 'stall_tv', durationMs: 1800, probability: 0.9, cooldownMs: 4000, priority: 5 }),
  meme({ id: 'head-splat', title: 'DIRECT HIT!', caption: 'Calendar invite: ACCEPTED.', emoji: '💥', category: 'head_splat', presentation: 'sticker', durationMs: 1400, probability: 0.75, cooldownMs: 4000, priority: 4 }),
  meme({ id: 'head-comic', title: 'BREAKING NEWS', caption: 'Local target discovers tomatoes are real.', emoji: '📰', category: 'head_splat', presentation: 'comic_panel', durationMs: 1800, probability: 0.6, cooldownMs: 5000, priority: 3 }),
  meme({ id: 'miss-wifi', title: 'WIFI LAG THA KYA?', caption: 'That one went straight to the spam folder.', emoji: '📡', category: 'miss', presentation: 'popup_card', durationMs: 1600, probability: 0.9, cooldownMs: 5000, priority: 3 }),
  meme({ id: 'miss-circle', title: "LET'S CIRCLE BACK", caption: 'On your aim. Next sprint.', emoji: '🔁', category: 'miss', presentation: 'falcon_bubble', durationMs: 1600, probability: 0.9, cooldownMs: 5000, priority: 3 }),
  meme({ id: 'dodge-matrix', title: 'MATRIX MODE!', caption: 'Dodged faster than a Friday 5:30 PM meeting.', emoji: '🕶️', category: 'dodge', presentation: 'stall_tv', durationMs: 1600, probability: 0.6, cooldownMs: 5000, priority: 3 }),
  meme({ id: 'dodge-side', title: 'NOT MY TASK', caption: 'Ownership successfully avoided.', emoji: '🙅', category: 'dodge', presentation: 'side_gif', durationMs: 1500, probability: 0.55, cooldownMs: 5000, priority: 2 }),
  meme({ id: 'combo', title: 'COMBO STREAK!', caption: 'HR called. They want your aim for Q4.', emoji: '🔥', category: 'combo', presentation: 'comic_panel', durationMs: 1800, probability: 0.95, cooldownMs: 3000, priority: 6 }),
  meme({ id: 'colour-bomb', title: 'HOLI CAME EARLY!', caption: 'Rainbow KPIs achieved.', emoji: '🎨', category: 'colour_bomb', presentation: 'side_gif', durationMs: 1600, probability: 0.85, cooldownMs: 3000, priority: 4 }),
  meme({ id: 'golden', title: 'GOLDEN TOMATO UNLOCKED!', caption: 'Legendary carnival energy detected.', emoji: '🌟', category: 'golden_tomato', presentation: 'fullscreen_flash', durationMs: 1500, probability: 1, cooldownMs: 2000, priority: 10 }),
  meme({ id: 'last-throw', title: 'FINAL THROW BEFORE EOD', caption: 'Make it count. Or blame the WiFi.', emoji: '⏰', category: 'last_throw', presentation: 'stall_tv', durationMs: 1600, probability: 0.9, cooldownMs: 3000, priority: 5 }),
  meme({ id: 'rare-meeting', title: 'SURPRISE MEETING!', caption: '"Quick sync". Estimated: 2 hours.', emoji: '📅', category: 'rare_event', presentation: 'stall_tv', durationMs: 1800, probability: 0.95, cooldownMs: 4000, priority: 6 }),
  meme({ id: 'low-score', title: 'PEACEFUL VIBES ONLY', caption: 'Zero tomatoes harmed. Zero targets either.', emoji: '🕊️', category: 'low_score', presentation: 'popup_card', durationMs: 2200, probability: 1, cooldownMs: 1000, priority: 5 }),
  meme({ id: 'high-score', title: 'APPRAISAL BONUS UNLOCKED!', caption: 'Certified Deadline Destroyer.', emoji: '🏆', category: 'high_score', presentation: 'comic_panel', durationMs: 2200, probability: 1, cooldownMs: 1000, priority: 7 }),
  meme({ id: 'perfect', title: 'PERFECT ROUND', caption: '10 out of 10. The falcons are speechless.', emoji: '💯', category: 'perfect_round', presentation: 'fullscreen_flash', durationMs: 1800, probability: 1, cooldownMs: 1000, priority: 9 }),
  meme({ id: 'game-over', title: 'THAT IS A WRAP', caption: 'Logging off. Stress: also logged off.', emoji: '🎬', category: 'game_over', presentation: 'popup_card', durationMs: 1800, probability: 1, cooldownMs: 1000, priority: 3 }),
];

function makeCartoonMaskSvg(bg: string, hair: string, mouth: 'grin' | 'o' | 'smirk'): string {
  const mouths = {
    grin: '<path d="M52 112 Q80 140 108 112 Z" fill="#7F1D1D" stroke="#181B20" stroke-width="5"/>',
    o: '<ellipse cx="80" cy="118" rx="11" ry="14" fill="#7F1D1D" stroke="#181B20" stroke-width="5"/>',
    smirk: '<path d="M58 116 Q86 128 104 108" fill="none" stroke="#181B20" stroke-width="6" stroke-linecap="round"/>',
  };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">
    <rect width="160" height="160" fill="${bg}"/>
    <ellipse cx="80" cy="88" rx="54" ry="60" fill="#F2C29B" stroke="#181B20" stroke-width="6"/>
    <path d="M26 74 Q80 10 134 74 Q122 36 80 32 Q38 36 26 74 Z" fill="${hair}" stroke="#181B20" stroke-width="5"/>
    <circle cx="60" cy="84" r="9" fill="#181B20"/><circle cx="100" cy="84" r="9" fill="#181B20"/>
    <circle cx="63" cy="81" r="3" fill="#FFF"/><circle cx="103" cy="81" r="3" fill="#FFF"/>
    ${mouths[mouth]}
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/** Clearly fictional placeholders for testing the mask flow without SharePoint. */
export const DEMO_MASKS: ApprovedMaskEntry[] = [
  { assetId: 'demo-mask-01', displayName: 'Demo Mask: Captain Deadline', department: 'Fictional', photoUrl: makeCartoonMaskSvg('#F05D5E', '#1E293B', 'grin'), consentStatus: 'approved', enabled: true },
  { assetId: 'demo-mask-02', displayName: 'Demo Mask: Professor Follow-Up', department: 'Fictional', photoUrl: makeCartoonMaskSvg('#1F7A86', '#4C1D95', 'o'), consentStatus: 'approved', enabled: true },
  { assetId: 'demo-mask-03', displayName: 'Demo Mask: Agent Quick-Call', department: 'Fictional', photoUrl: makeCartoonMaskSvg('#FFD166', '#7C2D12', 'smirk'), consentStatus: 'approved', enabled: true },
  { assetId: 'demo-mask-04', displayName: 'Demo Mask: Pending Consent', department: 'Fictional', photoUrl: makeCartoonMaskSvg('#999999', '#333333', 'o'), consentStatus: 'pending', enabled: true },
];

export function isSelectableMask(m: ApprovedMaskEntry): boolean {
  return m.enabled && m.consentStatus === 'approved';
}

export function filterMasks(all: ApprovedMaskEntry[], query: string): ApprovedMaskEntry[] {
  const q = query.trim().toLowerCase();
  if (q.length < MASK_SEARCH_MIN_CHARS) return [];
  return all
    .filter(isSelectableMask)
    .filter((m) => m.displayName.toLowerCase().includes(q))
    .slice(0, MASK_SEARCH_MAX_RESULTS);
}

export class LocalAssetProvider implements AssetProvider {
  readonly mode = 'local' as const;

  constructor(private readonly demoMasksEnabled = false) {}

  async getMemeManifest(): Promise<MemeAssetEntry[]> {
    return DEFAULT_LOCAL_MEMES.filter((m) => m.enabled && m.approved);
  }

  async masksAvailable(): Promise<boolean> {
    return this.demoMasksEnabled;
  }

  async searchApprovedMasks(query: string): Promise<ApprovedMaskEntry[]> {
    if (!this.demoMasksEnabled) return [];
    return filterMasks(DEMO_MASKS, query);
  }

  async getMaskImageUrl(assetId: string): Promise<string | null> {
    if (!this.demoMasksEnabled) return null;
    const found = DEMO_MASKS.find((m) => m.assetId === assetId && isSelectableMask(m));
    return found?.photoUrl ?? null;
  }
}
