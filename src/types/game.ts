export type DifficultyId = 'intern' | 'corporate' | 'monday';

export type WeaponId =
  | 'tomato'
  | 'egg'
  | 'cow_dung'
  | 'mud'
  | 'paper_ball'
  | 'carnival_ball'
  | 'colour_bomb'
  | 'sticky_notes'
  | 'golden_tomato';

/** The five default ids ('saurav', 'prakhar', 'paramdeep', 'rajat', 'anubhav') plus generated Trendy Deal ids. */
export type CharacterId = string;

export type LanguageMode = 'hinglish' | 'english' | 'hindi';

export type CharacterState =
  | 'idle'
  | 'nervous'
  | 'overconfident'
  | 'taunting'
  | 'anticipating'
  | 'dodge_left'
  | 'dodge_right'
  | 'duck'
  | 'jump'
  | 'hiding'
  | 'hit_stunned'
  | 'recovering'
  | 'celebrate_miss'
  | 'defeat'
  | 'victory';

export type MemeCategory =
  | 'hit'
  | 'miss'
  | 'first_hit'
  | 'dodge'
  | 'head_splat'
  | 'combo'
  | 'colour_bomb'
  | 'last_throw'
  | 'high_score'
  | 'low_score'
  | 'perfect_round'
  | 'golden_tomato'
  | 'game_over'
  | 'rare_event';

export type MemePresentation =
  | 'popup_card'
  | 'stall_tv'
  | 'falcon_bubble'
  | 'side_gif'
  | 'fullscreen_flash'
  | 'comic_panel'
  | 'sticker';

export type HairStyle = 'spiky' | 'swoop' | 'curly' | 'glasses' | 'beanie';

export interface CharacterProfile {
  id: CharacterId;
  name: string;
  outfit: 'jacket' | 'hoodie';
  jacketColor: string;
  accentColor: string;
  skinTone: string;
  hairColor: string;
  hairStyle: HairStyle;
  idleTagline: string;
  bio: string;
  /** Round face photo (public/faces/…) shown instead of the cartoon face, by default. */
  facePhoto?: string;
}

export interface WeaponDefinition {
  id: WeaponId;
  name: string;
  emoji: string;
  color: string;
  secondaryColor: string;
  /** Visual heft: affects spin speed and impact shake. */
  weight: number;
  /** Multiplier on gravity: < 1 floats (paper), > 1 drops fast (egg). */
  gravityScale: number;
  /** Multiplier on flight speed: > 1 arrives sooner (less time for the target to dodge). */
  speedMultiplier: number;
  radius: number;
  caption: string;
  impactType: 'splat' | 'crack' | 'bounce' | 'powder' | 'notes' | 'confetti' | 'dung' | 'mud';
  /** Golden tomato: earned by reaching this combo, consumed on use. */
  unlockCombo?: number;
  description: string;
}

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  caption: string;
  /** Patrol speed in design pixels / second. */
  moveSpeed: number;
  /** Base chance the target tries to dodge a throw that would hit. */
  dodgeChance: number;
  /** Lateral dodge distance in design pixels. */
  dodgeSpeed: number;
  /** Reaction delay before a dodge starts (ms). Lower = harder. */
  reactionMs: number;
  /** Never dodge more than this many throws in a row (keeps it hittable). */
  maxConsecutiveDodges: number;
  /** Number of trajectory preview dots. 16 shows the full arc plus a landing reticle. */
  aimAssistDots: number;
  hitboxScale: number;
}

export interface AchievementTier {
  minScore: number;
  title: string;
  caption: string;
  badgeEmoji: string;
}

/** What the browser sees for an approved mask. Never contains SharePoint paths. */
export interface ApprovedMaskEntry {
  assetId: string;
  displayName: string;
  department?: string;
  /** Only present for local demo masks. Remote masks are fetched via a short-lived URL. */
  photoUrl?: string;
  consentStatus: 'approved' | 'pending' | 'revoked';
  enabled: boolean;
}

export interface MemeAssetEntry {
  id: string;
  type: 'image' | 'gif' | 'video' | 'audio' | 'comic';
  url?: string;
  title: string;
  caption: string;
  emoji?: string;
  category: MemeCategory;
  presentation: MemePresentation;
  durationMs: number;
  audioEnabled: boolean;
  probability: number;
  cooldownMs: number;
  priority: number;
  enabled: boolean;
  approved: boolean;
}

export interface SoundPreferences {
  masterVolume: number;
  musicEnabled: boolean;
  sfxEnabled: boolean;
  memeAudioEnabled: boolean;
}

export interface GameSettings {
  reducedMotion: boolean;
  quality: 'high' | 'lite';
  language: LanguageMode;
  aimMode: 'drag' | 'click';
}

export type HitZone = 'head' | 'center' | 'body' | 'miss';

export interface ThrowRecord {
  zone: HitZone;
  precise: boolean;
  weaponId: WeaponId;
  points: number;
}

export interface GameHudState {
  score: number;
  throwsRemaining: number;
  totalThrows: number;
  hits: number;
  misses: number;
  accuracy: number;
  currentCombo: number;
  bestCombo: number;
  stressLevel: number;
  selectedWeapon: WeaponId;
  goldenCharges: number;
  deadlineMode: boolean;
  isPaused: boolean;
  /** Who is in the hot seat right now (changes when the player picks a new target after a hit). */
  targetName: string;
}

export interface GameResultSummary {
  score: number;
  hits: number;
  misses: number;
  totalThrows: number;
  accuracy: number;
  bestCombo: number;
  stressReleased: number;
  achievement: AchievementTier;
  difficulty: DifficultyId;
  timestamp: string;
  durationMs: number;
  throws: ThrowRecord[];
  /** Hits per target name (targets can change after every hit). */
  targetHits?: Record<string, number>;
  /** Everyone who was in the hot seat this round, in order. */
  targetsFaced?: string[];
}

export interface LeaderboardEntry {
  id: string;
  nickname: string;
  score: number;
  accuracy: number;
  achievementTitle: string;
  date: string;
}

/** Everything the Phaser scene needs to start a round. */
export interface RoundSetup {
  characterId: CharacterId;
  difficulty: DifficultyId;
  /** Circular-cropped data URL of an approved mask, or null for the cartoon face. */
  maskDataUrl: string | null;
  settings: GameSettings;
  /** The customer's name, entered before the game. Used for greetings only; never sent anywhere by the game. */
  playerName: string;
}
