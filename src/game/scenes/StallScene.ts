import Phaser from 'phaser';
import { CARNIVAL_CONFIG, CHARACTERS, DIFFICULTIES, HIT_SOUND_FILES, ROSTER, WEAPONS, getAchievementForScore, getCharacter, trendyLinesFor } from '../../config/gameConfig';
import { CONTEXT_CAPTIONS, FALCON_DIALOGUES, MEETING_ALERT, TARGET_TAUNTS, pick } from '../../config/comedyBank';
import { soundEngine } from '../../services/audio/soundEngine';
import { DifficultyConfig, GameHudState, HitZone, RoundSetup, WeaponDefinition, WeaponId } from '../../types/game';
import { CartoonTarget } from '../characters/CartoonTarget';
import { FalconMascots } from '../characters/FalconMascots';
import { ImpactEffects } from '../effects/ImpactEffects';
import { computeLayout, StallLayout } from '../environment/layout';
import { addBulbs, addBunting, addSign, addWallClock, paintBackLayer, paintCounterLayer, paintFrontLayer } from '../environment/StallBackdrop';
import {
  BACK_WALL_Z,
  FlightResolution,
  LaunchParams,
  ThrowGeometry,
  hitTest,
  launchFromDrag,
  launchToPoint,
  maxPullFor,
  previewPoints,
  resolveFlight,
  sampleFlight,
} from '../physics/ballistics';
import { applyThrowOutcome, computeAccuracy, createInitialScoreState, ScoreState, throwsRemaining, throwsTaken } from '../scoring/scoringSystem';
import { GameBus } from '../systems/GameBus';
import { PHASE_FACTORS, decideDodge, nextPatrolDecision, roundPhase } from '../systems/TargetBrain';
import { createParticleTextures, createWeaponTextures, weaponTextureKey } from '../weapons/weaponTextures';

type Phase = 'intro' | 'ready' | 'flying' | 'cooldown' | 'event' | 'choosing' | 'over';

interface Flight {
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
  weapon: WeaponDefinition;
  lp: LaunchParams;
  resolution: FlightResolution;
  t: number;
  /** Set once the throw passed the target plane without hitting: flies on to the back wall. */
  passedPlane: boolean;
  dodgeAttempted: boolean;
  predictedHit: boolean;
}

export interface StallSceneData {
  setup: RoundSetup;
  bus: GameBus;
}

const SPLAT_COLORS: Record<WeaponId, number> = {
  tomato: 0xe53935,
  egg: 0xfacc15,
  cow_dung: 0x6b3f17,
  mud: 0x6b4423,
  paper_ball: 0xffffff,
  carnival_ball: 0xec4899,
  colour_bomb: 0x8b5cf6,
  sticky_notes: 0xfde047,
  golden_tomato: 0xf8c537,
};

export class StallScene extends Phaser.Scene {
  private setup!: RoundSetup;
  private bus!: GameBus;
  private L!: StallLayout;
  private geo!: ThrowGeometry;
  private difficulty!: DifficultyConfig;
  private lines = FALCON_DIALOGUES.hinglish;
  private taunts = TARGET_TAUNTS.hinglish;

  private target!: CartoonTarget;
  private currentId = '';
  private spectators: CartoonTarget[] = [];
  private falcons!: FalconMascots;
  private fx!: ImpactEffects;

  private held!: Phaser.GameObjects.Image;
  private band!: Phaser.GameObjects.Graphics;
  private preview!: Phaser.GameObjects.Graphics;
  private hint?: Phaser.GameObjects.Container;
  private reticle!: Phaser.GameObjects.Container;

  private score: ScoreState = createInitialScoreState();
  /** Hits per target name this round, and everyone who was in the hot seat (for the organiser's stats). */
  private targetHits: Record<string, number> = {};
  private targetsFaced: string[] = [];
  private weapon: WeaponId = 'tomato';
  private lastRegularWeapon: WeaponId = 'tomato';
  private phase: Phase = 'intro';
  private flight: Flight | null = null;
  private dragStart: Phaser.Math.Vector2 | null = null;
  private aimPoint: Phaser.Math.Vector2 | null = null;
  private consecutiveDodges = 0;
  private deadlineMode = false;
  private paused = false;
  private startedAt = 0;
  private nextPatrolThink = 0;
  private nextTaunt = 0;
  private usedEvents = new Set<string>();
  private unsubscribers: (() => void)[] = [];
  private rng = Math.random;

  constructor() {
    super('StallScene');
  }

  init(data: StallSceneData) {
    this.setup = data.setup;
    this.bus = data.bus;
    this.difficulty = DIFFICULTIES[data.setup.difficulty];
    this.lines = FALCON_DIALOGUES[data.setup.settings.language];
    this.taunts = TARGET_TAUNTS[data.setup.settings.language];
    this.score = createInitialScoreState(CARNIVAL_CONFIG.throwsPerRound);
    this.targetHits = {};
    this.targetsFaced = [];
    this.weapon = 'tomato';
    this.lastRegularWeapon = 'tomato';
    this.phase = 'intro';
    this.flight = null;
    this.dragStart = null;
    this.aimPoint = null;
    this.consecutiveDodges = 0;
    this.deadlineMode = false;
    this.paused = false;
    this.usedEvents.clear();
    this.spectators = [];
  }

  /** Face photos for everyone who has one (public/faces), defaults and Trendy Deals. */
  preload() {
    for (const c of ROSTER) {
      const key = `face_${c.id}`;
      if (c.facePhoto && !this.textures.exists(key)) this.load.image(key, c.facePhoto);
    }
    // A missing photo just leaves the cartoon face.
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, () => {});
  }

  // ======================================================================== create
  create() {
    const { width, height } = this.scale;
    const L = (this.L = computeLayout(width, height));
    const { reducedMotion, quality } = this.setup.settings;
    const lite = quality === 'lite';
    const animate = !reducedMotion && !lite;
    this.geo = { launchX: L.launchX, launchY: L.launchY, floorY: L.floorY, planeScale: L.planeScale, s: L.s, width: L.W };

    createWeaponTextures(this);
    soundEngine.queuePreload(Object.values(HIT_SOUND_FILES));
    createParticleTextures(this);
    this.fx = new ImpactEffects(this, L.s, { lite, reducedMotion });

    // Layers
    paintBackLayer(this, L, lite);
    this.add.image(0, 0, 'stall_back').setOrigin(0).setDepth(0);
    addBunting(this, L, animate);
    addWallClock(this, L, !reducedMotion);
    paintFrontLayer(this, L, lite);
    this.add.image(0, 0, 'stall_front').setOrigin(0).setDepth(30);
    addBulbs(this, L, animate);
    addSign(this, L, animate);
    paintCounterLayer(this, L);
    this.add.image(0, L.counterTopY, 'stall_counter').setOrigin(0).setDepth(40);
    this.addCounterProps();

    // Characters
    this.spawnCharacters(this.setup.characterId);
    this.loadMask();

    this.falcons = new FalconMascots(this, L, reducedMotion);

    // Throwing UI
    this.band = this.add.graphics().setDepth(44);
    this.preview = this.add.graphics().setDepth(62);
    this.held = this.add.image(L.launchX, L.launchY, weaponTextureKey(this.weapon)).setDepth(45);
    this.setHeldScale();
    this.reticle = this.buildReticle();
    this.drawBand();

    this.setupInput();
    this.setupBus();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.cleanup());
    this.events.once(Phaser.Scenes.Events.DESTROY, () => this.cleanup());

    this.startedAt = this.time.now;
    this.emitHud();
    this.bus.toUi.emit('ready');
    this.playOpening();
  }

  private addCounterProps() {
    const { L } = this;
    const s = L.s;
    // Slingshot pegs on the counter
    for (const dx of [-58, 58]) {
      const g = this.add.graphics().setDepth(43);
      g.fillStyle(0xa9822f, 1);
      g.lineStyle(3 * s, 0x181b20, 1);
      g.fillRoundedRect(L.launchX + dx * s - 6 * s, L.launchY - 28 * s, 12 * s, 44 * s, 5 * s);
      g.strokeRoundedRect(L.launchX + dx * s - 6 * s, L.launchY - 28 * s, 12 * s, 44 * s, 5 * s);
      g.fillStyle(0xf6dfa0, 1);
      g.fillCircle(L.launchX + dx * s, L.launchY - 28 * s, 8 * s);
      g.strokeCircle(L.launchX + dx * s, L.launchY - 28 * s, 8 * s);
    }
    // Ammo buckets
    const bucket = (x: number, items: WeaponId[]) => {
      const g = this.add.graphics().setDepth(42);
      const w = 74 * s;
      const h = 46 * s;
      const y = L.counterTopY - 4 * s;
      items.forEach((id, i) => {
        this.add
          .image(x - w / 3 + (i % 3) * (w / 3), y - h + 4 * s - Math.floor(i / 3) * 12 * s, weaponTextureKey(id))
          .setScale(0.5 * s)
          .setDepth(41.5);
      });
      g.fillStyle(0x0f5563, 1);
      g.lineStyle(3 * s, 0x181b20, 1);
      g.beginPath();
      g.moveTo(x - w / 2, y - h);
      g.lineTo(x + w / 2, y - h);
      g.lineTo(x + w / 2 - 8 * s, y);
      g.lineTo(x - w / 2 + 8 * s, y);
      g.closePath();
      g.fillPath();
      g.strokePath();
      g.fillStyle(0xe3b964, 1);
      g.fillRect(x - w / 2, y - h, w, 7 * s);
      g.strokeRect(x - w / 2, y - h, w, 7 * s);
    };
    const edge = L.portrait ? 0.14 : 0.2;
    bucket(L.W * edge, ['tomato', 'tomato', 'egg', 'tomato', 'egg']);
    bucket(L.W * (1 - edge), ['paper_ball', 'sticky_notes', 'carnival_ball', 'colour_bomb', 'paper_ball']);
    // Chit bowl + ticket sign (decorative, echoes the live stall)
    const bx = L.W * (L.portrait ? 0.3 : 0.33);
    const by = L.counterTopY - 6 * s;
    const bowl = this.add.graphics().setDepth(42);
    bowl.fillStyle(0xfff8e7, 1);
    for (let i = 0; i < 5; i++) bowl.fillRoundedRect(bx - 22 * s + i * 9 * s, by - 26 * s - (i % 2) * 5 * s, 10 * s, 14 * s, 2 * s);
    bowl.fillStyle(0xf05d5e, 1);
    bowl.lineStyle(3 * s, 0x181b20, 1);
    bowl.slice(bx, by - 16 * s, 30 * s, 0, Math.PI, false);
    bowl.fillPath();
    bowl.strokePath();
    const tx = L.W * (L.portrait ? 0.7 : 0.67);
    this.add
      .text(tx, by - 18 * s, '🎟 TICKETS', {
        fontFamily: 'Bangers, sans-serif',
        fontSize: `${16 * s}px`,
        color: '#181B20',
        backgroundColor: '#FFD166',
        padding: { x: 8 * s, y: 3 * s },
      })
      .setOrigin(0.5)
      .setDepth(42)
      .setAngle(-4);
  }

  /** Puts `id` in the hot seat; the other default targets watch from the sides. */
  private spawnCharacters(id: string) {
    const { L } = this;
    const reducedMotion = this.setup.settings.reducedMotion;
    this.target?.destroy();
    this.spectators.forEach((sp) => sp.destroy());
    this.spectators = [];
    const chosen = getCharacter(id);
    this.currentId = chosen.id;
    if (!this.targetsFaced.includes(chosen.name)) this.targetsFaced.push(chosen.name);
    CHARACTERS.filter((c) => c.id !== chosen.id)
      .slice(0, L.spectatorSlots.length)
      .forEach((p, i) => {
        const slot = L.spectatorSlots[i];
        const spec = new CartoonTarget(this, p, slot.x, slot.y, L.s, slot.x, slot.x, reducedMotion, 0.6, 18);
        spec.showNameTag(17);
        spec.applyCustomMask(`face_${p.id}`, false);
        this.spectators.push(spec);
      });
    this.target = new CartoonTarget(this, chosen, L.W / 2, L.floorY, L.s, L.targetMinX, L.targetMaxX, reducedMotion, 1, 20);
    this.target.showNameTag();
    // Face photo by default; an approved mask chosen in setup (original pick only) overrides it.
    if (chosen.id === this.setup.characterId && this.textures.exists('approved_mask')) this.target.applyCustomMask('approved_mask');
    else this.target.applyCustomMask(`face_${chosen.id}`, false);
  }

  private switchTarget(id: string) {
    if (this.phase !== 'choosing') return;
    if (id && id !== this.currentId) {
      this.spawnCharacters(id);
      const name = this.target.profile.name;
      this.target.nervous();
      this.time.delayedCall(250, () => this.target.say(`Main?! 😱`, 1200));
      this.falcons.say('chaos', `Next in the hot seat: ${name}!`, 1800);
      soundEngine.playBoing();
    } else {
      this.falcons.say('mastermind', 'Same target again. Personal dushmani? 😏', 1600);
    }
    this.emitHud();
    this.prepareNextThrow();
  }

  private loadMask() {
    const url = this.setup.maskDataUrl;
    if (!url) return;
    const key = 'approved_mask';
    if (this.textures.exists(key)) this.textures.remove(key);
    const onAdd = (k: string) => {
      if (k !== key) return;
      this.target.applyCustomMask(key);
      this.textures.off(Phaser.Textures.Events.ADD, onAdd);
    };
    this.textures.on(Phaser.Textures.Events.ADD, onAdd);
    // On failure the target simply keeps the fictional cartoon face.
    this.textures.once(Phaser.Textures.Events.ERROR, () => this.textures.off(Phaser.Textures.Events.ADD, onAdd));
    this.textures.addBase64(key, url);
  }

  private buildReticle() {
    const s = this.L.s;
    const c = this.add.container(0, 0).setDepth(63).setVisible(false);
    const g = this.add.graphics();
    g.lineStyle(4 * s, 0x181b20, 1);
    g.strokeCircle(0, 0, 18 * s);
    g.lineStyle(2.5 * s, 0xffd166, 1);
    g.strokeCircle(0, 0, 18 * s);
    g.lineBetween(-26 * s, 0, -10 * s, 0);
    g.lineBetween(10 * s, 0, 26 * s, 0);
    g.lineBetween(0, -26 * s, 0, -10 * s);
    g.lineBetween(0, 10 * s, 0, 26 * s);
    c.add(g);
    return c;
  }

  // ======================================================================== opening
  private playOpening() {
    const intro = pick(this.lines.intro, this.rng);
    const { currency, startingBalance } = CARNIVAL_CONFIG.wallet;
    const player = this.setup.playerName;
    this.target.nervous();
    this.spectators.forEach((sp, i) => this.time.delayedCall(i * 120, () => sp.celebrate()));
    this.falcons.say('mastermind', player ? `Welcome ${player}! ${currency}${startingBalance} in your wallet. 🍅` : intro[0], 2400);
    this.time.delayedCall(800, () => this.falcons.say('chaos', intro[1], 2000));
    this.time.delayedCall(this.setup.settings.reducedMotion ? 200 : 900, () => {
      this.phase = 'ready';
      this.showHint();
    });
  }

  private showHint() {
    if (this.hint || throwsTaken(this.score) > 0) return;
    const { L } = this;
    const s = L.s;
    const click = this.setup.settings.aimMode === 'click';
    const text = click ? 'TAP WHERE TO AIM, THEN TAP AGAIN TO THROW' : 'DRAG BACK & RELEASE TO THROW';
    const c = this.add.container(L.launchX, L.launchY - 70 * s).setDepth(64);
    const t = this.add
      .text(0, 0, text, {
        fontFamily: 'Bangers, sans-serif',
        fontSize: `${(L.portrait ? 22 : 20) * s}px`,
        color: '#FFF8E7',
        backgroundColor: '#181B20',
        padding: { x: 10 * s, y: 5 * s },
        align: 'center',
        wordWrap: { width: L.W * 0.8 },
      })
      .setOrigin(0.5);
    const hand = this.add.text(0, 40 * s, click ? '👆' : '👇', { fontSize: `${30 * s}px` }).setOrigin(0.5);
    c.add([t, hand]);
    if (!this.setup.settings.reducedMotion) {
      this.tweens.add({ targets: hand, y: 70 * s, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    this.hint = c;
  }

  private hideHint() {
    this.hint?.destroy();
    this.hint = undefined;
  }

  // ======================================================================== input
  private setupInput() {
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (p: Phaser.Input.Pointer) => this.onPointerDown(p));
    this.input.on(Phaser.Input.Events.POINTER_MOVE, (p: Phaser.Input.Pointer) => this.onPointerMove(p));
    this.input.on(Phaser.Input.Events.POINTER_UP, (p: Phaser.Input.Pointer) => this.onPointerUp(p));
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, (p: Phaser.Input.Pointer) => this.onPointerUp(p));

    const kb = this.input.keyboard;
    if (kb) {
      const step = 18 * this.L.s;
      kb.on('keydown-LEFT', () => this.nudgeAim(-step, 0));
      kb.on('keydown-RIGHT', () => this.nudgeAim(step, 0));
      kb.on('keydown-UP', () => this.nudgeAim(0, -step));
      kb.on('keydown-DOWN', () => this.nudgeAim(0, step));
      kb.on('keydown-SPACE', () => this.throwAtAimPoint());
      kb.on('keydown-ENTER', () => this.throwAtAimPoint());
    }
  }

  private canAim() {
    return this.phase === 'ready' && !this.paused;
  }

  private onPointerDown(p: Phaser.Input.Pointer) {
    if (!this.canAim()) return;
    soundEngine.unlock();
    if (this.setup.settings.aimMode === 'click') {
      const pt = this.clampAim(p.x, p.y);
      if (this.aimPoint && Phaser.Math.Distance.Between(pt.x, pt.y, this.aimPoint.x, this.aimPoint.y) < 46 * this.L.s) {
        this.throwAtAimPoint();
      } else {
        this.setAimPoint(pt.x, pt.y);
      }
      return;
    }
    this.dragStart = new Phaser.Math.Vector2(p.x, p.y);
    this.hideHint();
  }

  private onPointerMove(p: Phaser.Input.Pointer) {
    if (!this.dragStart || !this.canAim()) return;
    const dx = p.x - this.dragStart.x;
    const dy = p.y - this.dragStart.y;
    const lp = launchFromDrag(dx, dy, this.geo, WEAPONS[this.weapon]);
    // Pull the held throwable back like a slingshot
    const maxPull = maxPullFor(this.geo);
    const len = Math.hypot(dx, dy);
    const k = len > 0 ? Math.min(len, maxPull) / len : 0;
    this.held.setPosition(this.L.launchX + dx * k * 0.35, this.L.launchY + dy * k * 0.35);
    this.drawBand();
    this.drawPreview(lp);
  }

  private onPointerUp(p: Phaser.Input.Pointer) {
    if (!this.dragStart) return;
    const dx = p.x - this.dragStart.x;
    const dy = p.y - this.dragStart.y;
    this.dragStart = null;
    this.preview.clear();
    if (!this.canAim()) return this.resetHeld();
    const lp = launchFromDrag(dx, dy, this.geo, WEAPONS[this.weapon]);
    if (!lp) {
      this.resetHeld();
      return;
    }
    this.launch(lp);
  }

  private clampAim(x: number, y: number) {
    const { L } = this;
    return new Phaser.Math.Vector2(
      Phaser.Math.Clamp(x, L.stallLeft + 20 * L.s, L.stallRight - 20 * L.s),
      Phaser.Math.Clamp(y, L.canopyBottom, L.panelTopY + 10 * L.s)
    );
  }

  private setAimPoint(x: number, y: number) {
    this.aimPoint = new Phaser.Math.Vector2(x, y);
    this.reticle.setPosition(x, y).setVisible(true);
    this.hideHint();
    this.drawPreview(launchToPoint(x, y, this.geo, WEAPONS[this.weapon]));
  }

  private nudgeAim(dx: number, dy: number) {
    if (!this.canAim()) return;
    const start = this.aimPoint ?? new Phaser.Math.Vector2(this.target.root.x, this.L.floorY - 110 * this.L.s);
    const pt = this.clampAim(start.x + dx, start.y + dy);
    this.setAimPoint(pt.x, pt.y);
  }

  private throwAtAimPoint() {
    if (!this.canAim()) return;
    if (!this.aimPoint) {
      this.nudgeAim(0, 0);
      return;
    }
    const lp = launchToPoint(this.aimPoint.x, this.aimPoint.y, this.geo, WEAPONS[this.weapon]);
    this.launch(lp);
  }

  private drawBand() {
    const { L } = this;
    const s = L.s;
    this.band.clear();
    if (this.phase === 'over') return;
    this.band.lineStyle(5 * s, 0x7a1f1f, 1);
    this.band.lineBetween(L.launchX - 58 * s, L.launchY - 28 * s, this.held.x, this.held.y);
    this.band.lineBetween(L.launchX + 58 * s, L.launchY - 28 * s, this.held.x, this.held.y);
  }

  private drawPreview(lp: LaunchParams | null) {
    const g = this.preview;
    g.clear();
    if (!lp) return;
    const s = this.L.s;
    const pts = previewPoints(this.geo, lp, this.difficulty.aimAssistDots);
    pts.forEach((pt, i) => {
      const a = 1 - (i / Math.max(1, pts.length)) * 0.6;
      g.fillStyle(0x181b20, a * 0.6);
      g.fillCircle(pt.x, pt.y + 2 * s, 6 * s * pt.scale);
      g.fillStyle(0xfff8e7, a);
      g.fillCircle(pt.x, pt.y, 5 * s * pt.scale);
    });
    // Intern assist: show exactly where the throw lands
    if (this.difficulty.aimAssistDots >= 13) {
      const end = resolveFlight(this.geo, lp).sample;
      g.lineStyle(3 * s, 0xffd166, 1);
      g.strokeCircle(end.x, end.y, 14 * s);
      g.lineBetween(end.x - 20 * s, end.y, end.x + 20 * s, end.y);
      g.lineBetween(end.x, end.y - 20 * s, end.x, end.y + 20 * s);
    }
    // Power ring around the held item (shape + number, not colour alone)
    const { launchX, launchY } = this.L;
    g.lineStyle(6 * s, 0x181b20, 0.6);
    g.beginPath();
    g.arc(launchX, launchY, 40 * s, -Math.PI / 2, Math.PI * 1.5);
    g.strokePath();
    const col = lp.power < 0.35 ? 0x22c55e : lp.power < 0.7 ? 0xffd166 : 0xf05d5e;
    g.lineStyle(6 * s, col, 1);
    g.beginPath();
    g.arc(launchX, launchY, 40 * s, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * lp.power);
    g.strokePath();
  }

  private setHeldScale() {
    const w = WEAPONS[this.weapon];
    const size = w.radius * 2 * 1.45 * this.L.s;
    this.held.setTexture(weaponTextureKey(this.weapon)).setDisplaySize(size, size);
  }

  private resetHeld() {
    this.held.setPosition(this.L.launchX, this.L.launchY).setVisible(this.phase !== 'over');
    this.setHeldScale();
    this.drawBand();
  }

  // ======================================================================== bus
  private setupBus() {
    this.unsubscribers.push(
      this.bus.toScene.on('selectWeapon', (id) => this.selectWeapon(id)),
      this.bus.toScene.on('pause', (p) => this.setPaused(p)),
      this.bus.toScene.on('keyboardThrow', () => this.throwAtAimPoint()),
      this.bus.toScene.on('nudgeAim', ({ dx, dy }) => this.nudgeAim(dx * this.L.s, dy * this.L.s)),
      this.bus.toScene.on('switchTarget', (id) => this.switchTarget(id))
    );
  }

  private selectWeapon(id: WeaponId) {
    if (id === 'golden_tomato' && this.score.goldenCharges <= 0) return;
    if (this.weapon === id) return;
    this.weapon = id;
    if (id !== 'golden_tomato') this.lastRegularWeapon = id;
    if (this.phase !== 'flying') this.resetHeld();
    if (this.aimPoint) this.drawPreview(launchToPoint(this.aimPoint.x, this.aimPoint.y, this.geo, WEAPONS[id]));
    soundEngine.playClick();
    this.emitHud();
  }

  private setPaused(p: boolean) {
    if (p === this.paused || this.phase === 'over') return;
    this.paused = p;
    if (p) {
      this.dragStart = null;
      this.preview.clear();
      this.resetHeld();
      this.tweens.pauseAll();
      this.time.paused = true;
      soundEngine.stopMusic();
    } else {
      this.tweens.resumeAll();
      this.time.paused = false;
      soundEngine.startMusic(this.deadlineMode);
    }
    this.emitHud();
  }

  private emitHud() {
    const st = this.score;
    const hud: GameHudState = {
      score: st.score,
      throwsRemaining: throwsRemaining(st),
      totalThrows: st.totalThrows,
      hits: st.hits,
      misses: st.misses,
      accuracy: computeAccuracy(st.hits, st.misses),
      currentCombo: st.currentCombo,
      bestCombo: st.bestCombo,
      stressLevel: st.stressLevel,
      selectedWeapon: this.weapon,
      goldenCharges: st.goldenCharges,
      deadlineMode: this.deadlineMode,
      isPaused: this.paused,
      targetName: this.target?.profile.name ?? '',
    };
    this.bus.toUi.emit('hud', hud);
  }

  // ======================================================================== throwing
  private launch(lp: LaunchParams) {
    const weapon = WEAPONS[this.weapon];
    this.phase = 'flying';
    this.preview.clear();
    this.reticle.setVisible(false);
    this.aimPoint = null;
    this.hideHint();
    soundEngine.playThrowWhoosh();
    soundEngine.playCoin();
    const { currency, costPerShot } = CARNIVAL_CONFIG.wallet;
    this.fx.floatingText(this.L.launchX + 70 * this.L.s, this.L.launchY - 40 * this.L.s, `-${currency}${costPerShot}`, '#FFD166', 24);

    const sprite = this.add.image(this.L.launchX, this.L.launchY, weaponTextureKey(weapon.id)).setDepth(46);
    const size = weapon.radius * 2 * 1.45 * this.L.s;
    sprite.setDisplaySize(size, size);
    const shadow = this.add.ellipse(this.L.launchX, this.L.launchY, size, size * 0.3, 0x000000, 0.3).setDepth(7);
    this.held.setVisible(false);
    this.band.clear();

    const resolution = resolveFlight(this.geo, lp);
    const flight: Flight = { sprite, shadow, weapon, lp, resolution, t: 0, passedPlane: false, dodgeAttempted: false, predictedHit: false };
    this.flight = flight;

    // Predict and let the target react
    if (resolution.kind === 'plane') {
      const end = resolution.sample;
      const blocked = end.y > this.L.panelTopY;
      const predicted = blocked
        ? { zone: 'miss' as HitZone }
        : hitTest(end.x, end.y, this.target.pose(), this.projectileRadiusLocal(weapon), this.difficulty.hitboxScale);
      flight.predictedHit = predicted.zone !== 'miss';
      const decision = decideDodge({
        willHit: flight.predictedHit,
        predictedZone: predicted.zone,
        throwIndex: throwsTaken(this.score),
        totalThrows: this.score.totalThrows,
        consecutiveDodges: this.consecutiveDodges,
        consecutiveMisses: this.score.consecutiveMisses,
        difficulty: this.difficulty,
        targetX: this.target.root.x,
        boundsMin: this.L.targetMinX,
        boundsMax: this.L.targetMaxX,
        rng: this.rng,
      });
      if (decision.dodge && !this.target.busy) {
        flight.dodgeAttempted = true;
        this.target.anticipate();
        const type = decision.dodge;
        this.time.delayedCall(decision.reactionDelayMs, () => {
          if (this.flight === flight) this.target.dodge(type, this.difficulty.dodgeSpeed);
        });
      }
    }
  }

  private projectileRadiusLocal(w: WeaponDefinition) {
    // Projectile radius at the target plane, in target-local units (sprite is drawn at radius × 1.45).
    // The soft ball is deliberately the most forgiving.
    return w.radius * 1.45 * this.L.planeScale * (w.id === 'carnival_ball' ? 1.15 : 1);
  }

  update(time: number, delta: number) {
    if (this.paused) return;
    const dt = Math.min(delta, 50) / 1000;
    this.updateTarget(time, dt);
    if (this.flight) this.updateFlight(dt);
  }

  private updateTarget(time: number, dt: number) {
    const phase = roundPhase(throwsTaken(this.score), this.score.totalThrows);
    const speed = this.difficulty.moveSpeed * PHASE_FACTORS[phase].speed;
    // The target never stands still: the customer has to hit a moving target.
    const allowMove = this.phase !== 'over';
    this.target.update(time, dt, speed, allowMove);
    for (const sp of this.spectators) sp.update(time, dt, 0, false);

    if (this.phase === 'ready' && time > this.nextPatrolThink) {
      this.nextPatrolThink = time + 2200 + this.rng() * 1200;
      // Direction changes only; no stopping (pauseMs is ignored on purpose).
      const d = nextPatrolDecision(this.rng, phase);
      if (d.flip) this.target.flipDirection();
    }
    if (this.phase === 'ready' && time > this.nextTaunt) {
      this.nextTaunt = time + 7000 + this.rng() * 4000;
      if (this.startedAt + 3000 < time && !this.target.busy) this.target.say(pick(this.taunts, this.rng));
    }
  }

  private updateFlight(dt: number) {
    const f = this.flight!;
    f.t += dt;
    const endT = f.passedPlane ? this.backWallTime(f) : f.resolution.t;
    const t = Math.min(f.t, endT);
    const sm = sampleFlight(this.geo, f.lp, t);
    const base = f.weapon.radius * 2 * 1.45 * this.L.s;
    f.sprite.setPosition(sm.x, sm.y).setDisplaySize(base * sm.scale, base * sm.scale);
    f.sprite.rotation += dt * (8 / f.weapon.weight) * Math.sign(f.lp.vx || 1);
    const groundY = this.geo.launchY + (this.geo.floorY - this.geo.launchY) * sm.z;
    f.shadow.setPosition(sm.x, groundY).setSize(base * sm.scale, base * sm.scale * 0.3);
    f.shadow.setAlpha(Math.max(0.08, 0.35 - sm.h / (900 * this.L.s)));

    if (f.t < endT) return;
    if (f.passedPlane) {
      this.finishBackWall(f, sm);
    } else if (f.resolution.kind === 'short') {
      this.resolveShort(f, sm);
    } else {
      this.resolvePlane(f, sm);
    }
  }

  private backWallTime(f: Flight) {
    const tWall = f.lp.flightTime * BACK_WALL_Z;
    const tGround = (2 * f.lp.vh) / f.lp.gravity;
    return Math.min(tWall, tGround);
  }

  // ======================================================================== outcomes
  private resolveShort(f: Flight, sm: { x: number; y: number }) {
    this.endFlight(f);
    this.impactSound(f.weapon, true);
    if (f.weapon.impactType === 'bounce') {
      this.fx.bounceBall(sm.x, sm.y, f.weapon.id, f.sprite.scale, Math.sign(f.lp.vx || 1));
    } else {
      this.fx.splat(sm.x, sm.y, SPLAT_COLORS[f.weapon.id], 16 * this.L.planeScale + 6, 8, 1200);
    }
    this.registerMiss(f, 'short');
  }

  private resolvePlane(f: Flight, sm: { x: number; y: number }) {
    const { L } = this;
    const insideBooth = sm.x > L.stallLeft + 18 * L.s && sm.x < L.stallRight - 18 * L.s;
    // The booth panel blocks low throws
    if (insideBooth && sm.y > L.panelTopY) {
      this.endFlight(f);
      this.impactSound(f.weapon, true);
      if (f.weapon.impactType === 'bounce') {
        this.fx.bounceBall(sm.x, sm.y, f.weapon.id, f.sprite.scale, -Math.sign(f.lp.vx || 1));
      } else {
        this.fx.splat(sm.x, sm.y, SPLAT_COLORS[f.weapon.id], 14, 31, 1600);
      }
      this.registerMiss(f, 'blocked');
      return;
    }

    const result = hitTest(sm.x, sm.y, this.target.pose(), this.projectileRadiusLocal(f.weapon), this.difficulty.hitboxScale);
    if (result.zone !== 'miss' && this.target.state !== 'hiding') {
      this.endFlight(f);
      this.registerHit(f, result.zone, result.precise, sm, { x: result.localX, y: result.localY });
      return;
    }

    // Missed the target: keeps flying behind it towards the back wall
    f.passedPlane = true;
    f.sprite.setDepth(15);
    f.shadow.setDepth(1);
    this.spectators.forEach((sp) => {
      if (Math.abs(sp.root.x - sm.x) < 50 * L.s) sp.showEmote('!', 500);
    });
  }

  private finishBackWall(f: Flight, sm: { x: number; y: number; h: number }) {
    const { L } = this;
    this.endFlight(f);
    const overStall = sm.y < L.canopyBottom || sm.x < L.stallLeft || sm.x > L.stallRight;
    if (sm.h <= 0.5) {
      // Landed on the booth floor behind the target
      this.fx.splat(sm.x, sm.y, SPLAT_COLORS[f.weapon.id], 10, 9, 1000);
      this.impactSound(f.weapon, true);
      this.registerMiss(f, 'miss');
    } else if (overStall) {
      this.registerMiss(f, 'over');
    } else {
      if (f.weapon.impactType !== 'bounce') this.fx.splat(sm.x, sm.y, SPLAT_COLORS[f.weapon.id], 12, 5, 1500);
      this.impactSound(f.weapon, true);
      this.registerMiss(f, 'miss');
    }
  }

  private endFlight(f: Flight) {
    f.sprite.destroy();
    f.shadow.destroy();
    this.flight = null;
  }

  private impactSound(w: WeaponDefinition, soft = false) {
    switch (w.impactType) {
      case 'splat':
      case 'confetti':
        soundEngine.playTomatoSplat();
        break;
      case 'crack':
        soundEngine.playEggCrack();
        break;
      case 'bounce':
        soundEngine.playPaperBounce();
        break;
      case 'powder':
        if (soft) soundEngine.playTomatoSplat();
        else soundEngine.playColourExplosion();
        break;
      case 'notes':
        soundEngine.playPaperBounce();
        break;
      case 'dung':
        soundEngine.playTomatoSplat();
        break;
      case 'mud':
        soundEngine.playTomatoSplat();
        break;
    }
  }

  /** On-target hit sounds: tomato "pachh pachh", egg hen, cow dung fart, mud moo. */
  private hitSound(w: WeaponDefinition) {
    const file = HIT_SOUND_FILES[w.id];
    switch (w.id) {
      case 'tomato':
      case 'golden_tomato':
        soundEngine.playSample(file, () => soundEngine.playPachh());
        break;
      case 'egg':
        soundEngine.playEggCrack();
        soundEngine.playSample(file, () => soundEngine.playHenCluck(), 0.12);
        break;
      case 'cow_dung':
        soundEngine.playPachh();
        soundEngine.playSample(file, () => soundEngine.playFart(0.15));
        break;
      case 'mud':
        soundEngine.playPachh();
        soundEngine.playSample(file, () => soundEngine.playCowMoo(), 0.2);
        break;
      default:
        if (file) soundEngine.playSample(file, () => this.impactSound(w));
        else this.impactSound(w);
    }
  }

  private registerHit(
    f: Flight,
    zone: HitZone,
    precise: boolean,
    sm: { x: number; y: number },
    local: { x: number; y: number }
  ) {
    const w = f.weapon;
    const wasFirstHit = this.score.hits === 0;
    const { next, pointsEarned, comboBonus, unlockedGoldenNow } = applyThrowOutcome(this.score, { zone, precise, weaponId: w.id });
    const stressBefore = this.score.stressLevel;
    this.score = next;
    this.consecutiveDodges = 0;
    const hitName = this.target.profile.name;
    this.targetHits[hitName] = (this.targetHits[hitName] ?? 0) + 1;

    // Visuals
    this.hitSound(w);
    const headHit = this.target.impact(w.impactType, local, SPLAT_COLORS[w.id]);
    const dir = Math.sign(f.lp.vx || 1);
    switch (w.impactType) {
      case 'splat':
        this.fx.tomatoSplat(sm.x, sm.y, 25);
        this.fx.shake(0.006 * w.weight);
        break;
      case 'crack':
        this.fx.eggCrack(sm.x, sm.y, 25);
        break;
      case 'bounce':
        this.fx.paperPop(sm.x, sm.y);
        this.fx.bounceBall(sm.x, sm.y, w.id, f.sprite.scale, -dir);
        this.fx.stunStars(this.target.root.x, this.target.root.y - 200 * this.L.s);
        if (w.id === 'paper_ball') this.time.delayedCall(450, () => this.target.say(pick(this.lines.paperTasks, this.rng), 1800));
        break;
      case 'powder':
        this.fx.powderCloud(sm.x, sm.y);
        this.target.addRainbowAccessories();
        break;
      case 'notes':
        this.target.addStickyNotes(Phaser.Utils.Array.Shuffle([...this.lines.stickyPhrases]).slice(0, 3));
        break;
      case 'confetti':
        this.fx.goldenSplat(sm.x, sm.y, 25);
        this.fx.shake(0.01, 220);
        break;
      case 'dung':
        this.fx.dungSplat(sm.x, sm.y, 25);
        this.fx.shake(0.007 * w.weight);
        break;
      case 'mud':
        this.fx.mudSplash(sm.x, sm.y, 25);
        this.fx.shake(0.006 * w.weight);
        break;
    }

    // Trendy Deal: the person's catchphrase
    const lines = trendyLinesFor(this.currentId);
    if (lines.length > 0) {
      const line = pick(lines, this.rng);
      this.time.delayedCall(300, () => this.target.say(line, CARNIVAL_CONFIG.trendyQuoteMs, true));
      this.bus.toUi.emit('trendyDeal', { name: this.target.profile.name, line });
    }
    const label = precise ? `PRECISE! +${pointsEarned}` : `+${pointsEarned}`;
    this.fx.floatingText(sm.x, sm.y - 30 * this.L.s, label, zone === 'body' ? '#FFF8E7' : '#FFD166', precise ? 34 : 30);
    if (comboBonus > 0) {
      this.time.delayedCall(260, () =>
        this.fx.floatingText(this.L.W / 2, this.L.canopyBottom + 60 * this.L.s, `${next.currentCombo}× COMBO +${comboBonus}`, '#F4A261', 40)
      );
    }
    this.spectators.forEach((sp, i) => this.rng() < 0.5 && this.time.delayedCall(150 + i * 80, () => sp.celebrate()));

    // Commentary: contextual, not every throw
    if (w.id === 'golden_tomato') {
      this.falcons.react('celebrate');
      this.falcons.say('chaos', 'LEGENDARY!!! 😎', 2000);
      this.fx.tomatoRain(this.L.W, this.L.roofY - 40 * this.L.s, this.L.floorY, 2);
      this.caption(w.caption, 'legend');
    } else if (comboBonus > 0) {
      soundEngine.playFalconCelebrate();
      this.falcons.react('celebrate');
      this.falcons.say('mastermind', pick(this.lines.combo, this.rng));
      this.falcons.showScorecards('10', '11');
      this.caption(pick(CONTEXT_CAPTIONS.combo, this.rng), 'legend');
    } else if (headHit) {
      this.falcons.react('shock');
      this.falcons.say('chaos', pick(this.lines.headHit, this.rng));
      this.caption(w.caption, 'hit');
    } else {
      if (this.rng() < 0.6) this.falcons.say(this.rng() < 0.5 ? 'chaos' : 'mastermind', pick(this.lines.hit, this.rng));
      if (this.rng() < 0.3) this.falcons.showScorecards(String(7 + Math.floor(this.rng() * 3)), String(9 + Math.floor(this.rng() * 2)));
      this.caption(w.caption, 'hit');
    }

    if (stressBefore > 0 && next.stressLevel === 0) {
      this.time.delayedCall(700, () => {
        soundEngine.playVictoryFanfare();
        this.caption(CONTEXT_CAPTIONS.stressZero[0], 'legend');
        this.fx.confetti(this.L.W / 2, this.L.canopyBottom, 60);
      });
    }

    // Memes
    if (unlockedGoldenNow) {
      this.time.delayedCall(500, () => {
        this.falcons.say('mastermind', this.lines.golden, 2200);
        this.bus.toUi.emit('meme', { category: 'golden_tomato', force: true });
      });
    } else if (comboBonus > 0) this.bus.toUi.emit('meme', { category: 'combo' });
    else if (wasFirstHit) this.bus.toUi.emit('meme', { category: 'first_hit' });
    else if (headHit) this.bus.toUi.emit('meme', { category: 'head_splat' });
    else if (w.impactType === 'powder') this.bus.toUi.emit('meme', { category: 'colour_bomb' });
    else this.bus.toUi.emit('meme', { category: 'hit' });

    this.afterThrow(w.id, true);
  }

  private registerMiss(f: Flight, kind: 'short' | 'over' | 'blocked' | 'miss') {
    const w = f.weapon;
    const { next } = applyThrowOutcome(this.score, { zone: 'miss', precise: false, weaponId: w.id });
    this.score = next;
    const dodged = f.dodgeAttempted && f.predictedHit;

    if (dodged) {
      this.consecutiveDodges++;
      soundEngine.playSurprise();
      this.time.delayedCall(250, () => this.target.celebrateDodge(pick(this.taunts, this.rng)));
      this.falcons.react(this.rng() < 0.35 ? 'fall_over' : 'shock');
      this.falcons.say('mastermind', pick(this.lines.dodge, this.rng));
      this.caption(pick(CONTEXT_CAPTIONS.dodge, this.rng), 'miss');
      this.bus.toUi.emit('meme', { category: 'dodge' });
    } else {
      this.consecutiveDodges = 0;
      const streak = next.consecutiveMisses >= 3;
      this.target.celebrateMiss(this.rng() < 0.5 ? pick(this.taunts, this.rng) : null);
      if (streak) {
        this.falcons.react('cover_eyes');
        this.falcons.say('mastermind', pick(this.lines.missStreak, this.rng));
        this.bus.toUi.emit('meme', { category: 'miss', force: next.consecutiveMisses === 3 });
      } else {
        this.falcons.react('laugh');
        if (this.rng() < 0.6) this.falcons.say('chaos', pick(this.lines.miss, this.rng));
      }
      const cap = kind === 'short' ? CONTEXT_CAPTIONS.short : kind === 'over' ? CONTEXT_CAPTIONS.over : kind === 'blocked' ? CONTEXT_CAPTIONS.blocked : CONTEXT_CAPTIONS.miss;
      this.caption(pick(cap, this.rng), 'miss');
    }
    this.afterThrow(w.id, false);
  }

  private caption(text: string, tone: 'hit' | 'miss' | 'info' | 'legend') {
    this.bus.toUi.emit('caption', { text, tone });
  }

  // ======================================================================== round flow
  private afterThrow(usedWeapon: WeaponId, wasHit: boolean) {
    if (usedWeapon === 'golden_tomato') {
      this.weapon = this.score.goldenCharges > 0 ? 'golden_tomato' : this.lastRegularWeapon;
    }
    this.phase = 'cooldown';
    this.emitHud();

    if (throwsRemaining(this.score) <= 0) {
      this.time.delayedCall(wasHit ? CARNIVAL_CONFIG.trendyQuoteMs : 1300, () => this.endRound());
      return;
    }
    if (wasHit) {
      // Let the catchphrase stay up, then the customer may pick a new target.
      this.time.delayedCall(CARNIVAL_CONFIG.trendyQuoteMs, () => {
        if (this.phase !== 'cooldown') return;
        this.phase = 'choosing';
        this.bus.toUi.emit('chooseTarget', { currentId: this.currentId });
      });
      return;
    }
    this.time.delayedCall(950, () => this.prepareNextThrow());
  }

  private prepareNextThrow() {
    if (this.phase === 'over') return;
    const remaining = throwsRemaining(this.score);
    const cfg = CARNIVAL_CONFIG.rareEvents;
    this.resetHeld();

    // Deadline mode: last N throws
    if (cfg.deadlineMode.enabled && !this.deadlineMode && remaining <= cfg.deadlineMode.atRemaining) {
      this.deadlineMode = true;
      soundEngine.setMusicFast(true);
      this.falcons.say('chaos', this.lines.deadline, 2000);
      this.countdownBanner(`${remaining} THROWS LEFT!`);
      this.emitHud();
    }

    if (remaining === 1) {
      this.bus.toUi.emit('meme', { category: 'last_throw' });
      this.falcons.say('mastermind', this.lines.lastThrow, 2200);
      if (cfg.falseConfidence.enabled && this.rng() < cfg.falseConfidence.chance && !this.target.busy) {
        this.target.falseConfidenceDance(1800);
      }
      this.phase = 'ready';
      return;
    }

    if (throwsTaken(this.score) >= 1 && this.tryRareEvent()) return;
    this.phase = 'ready';
  }

  /** At most one rare event per throw and each event at most once per round. */
  private tryRareEvent(): boolean {
    const cfg = CARNIVAL_CONFIG.rareEvents;
    const candidates: [string, { enabled: boolean; chance: number }, () => void][] = [
      ['interference', cfg.falconInterference, () => this.eventFalconInterference()],
      ['meeting', cfg.meetingAlert, () => this.eventMeetingAlert()],
      ['rain', cfg.tomatoRain, () => this.eventTomatoRain()],
      ['argument', cfg.falconArgument, () => this.eventFalconArgument()],
    ];
    for (const [key, c, run] of Phaser.Utils.Array.Shuffle(candidates)) {
      if (!c.enabled || this.usedEvents.has(key)) continue;
      if (this.rng() < c.chance) {
        this.usedEvents.add(key);
        run();
        return true;
      }
    }
    return false;
  }

  private eventFalconInterference() {
    this.phase = 'event';
    const s = this.L.s;
    const from = this.falcons.dropPoint();
    const tomato = this.add.image(from.x, from.y, weaponTextureKey('tomato')).setDepth(37).setScale(0.6 * s);
    this.falcons.say('chaos', this.lines.interference[0], 1800);
    const landX = Phaser.Math.Clamp(from.x - 60 * s, this.L.stallLeft + 40 * s, this.L.stallRight - 40 * s);
    this.tweens.add({ targets: tomato, x: landX, duration: 700, ease: 'Linear' });
    this.tweens.add({
      targets: tomato,
      y: this.L.panelTopY + 10 * s,
      angle: 400,
      duration: 700,
      ease: 'Quad.easeIn',
      onComplete: () => {
        this.fx.splat(tomato.x, tomato.y, 0xe53935, 14, 31, 1500);
        soundEngine.playTomatoSplat();
        tomato.destroy();
        this.falcons.react('shock');
        this.falcons.say('mastermind', this.lines.interference[1], 1800);
        this.target.showEmote('?!', 700);
        this.bus.toUi.emit('rareEvent', { label: 'FALCON INTERFERENCE!' });
      },
    });
    this.time.delayedCall(1300, () => this.phase === 'event' && (this.phase = 'ready'));
  }

  private eventMeetingAlert() {
    this.bus.toUi.emit('rareEvent', { label: `${MEETING_ALERT.title}: ${MEETING_ALERT.body}` });
    this.bus.toUi.emit('meme', { category: 'rare_event' });
    this.target.say(MEETING_ALERT.targetLine, 1500);
    this.target.hideBehindCounter(1300);
    // Player may throw while the target hides (the panel will block it).
    this.phase = 'ready';
  }

  private eventTomatoRain() {
    this.fx.tomatoRain(this.L.W, this.L.roofY - 60 * this.L.s, this.L.floorY - 20 * this.L.s, 2);
    this.falcons.say('chaos', 'TOMATO RAIN!! 🍅🍅🍅', 1800);
    this.bus.toUi.emit('rareEvent', { label: 'TOMATO RAIN! (Decorative. Your aim is still your problem.)' });
    this.phase = 'ready';
  }

  private eventFalconArgument() {
    this.phase = 'event';
    const [a, b] = pick(this.lines.argument, this.rng);
    this.falcons.react('argue');
    this.falcons.say('mastermind', a, 1700);
    this.time.delayedCall(800, () => this.falcons.say('chaos', b, 1700));
    this.time.delayedCall(900, () => this.phase === 'event' && (this.phase = 'ready'));
  }

  private countdownBanner(text: string) {
    const { L } = this;
    const t = this.add
      .text(L.W / 2, L.canopyBottom + 90 * L.s, text, {
        fontFamily: 'Bangers, sans-serif',
        fontSize: `${56 * L.s}px`,
        color: '#F05D5E',
        stroke: '#181B20',
        strokeThickness: 8 * L.s,
      })
      .setOrigin(0.5)
      .setDepth(75)
      .setScale(0.2);
    soundEngine.playCountdownTick();
    this.tweens.add({ targets: t, scale: 1, duration: 260, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, alpha: 0, delay: 1100, duration: 400, onComplete: () => t.destroy() });
  }

  private endRound() {
    if (this.phase === 'over') return;
    this.phase = 'over';
    this.preview.clear();
    this.reticle.setVisible(false);
    this.held.setVisible(false);
    this.band.clear();
    soundEngine.stopMusic();

    const st = this.score;
    const accuracy = computeAccuracy(st.hits, st.misses);
    const playerDidWell = accuracy >= 50;
    if (st.hits === 0) {
      // Ten shots, zero hits: GAME OVER.
      this.target.victory();
      this.spectators.forEach((sp) => sp.celebrate());
      soundEngine.playGameOver();
      this.falcons.react('laugh');
      this.falcons.say('chaos', 'GAME OVER! Wallet khaali, target safe. 😂', 2400);
      this.time.delayedCall(1200, () => this.emitRoundOver(accuracy));
      return;
    }
    if (playerDidWell) {
      this.target.defeat();
      this.spectators.forEach((sp) => sp.celebrate());
      soundEngine.playVictoryFanfare();
    } else {
      this.target.victory();
      soundEngine.playFalconCelebrate();
    }
    this.falcons.react('celebrate');
    this.falcons.showScorecards(String(Math.max(1, Math.round(accuracy / 10))), playerDidWell ? '11' : '10', 2600);
    this.falcons.say('mastermind', playerDidWell ? 'Round over. Respect.' : 'Round over. Practice at the live stall!', 2400);
    this.fx.confetti(this.L.W / 2, this.L.canopyBottom + 40 * this.L.s, 70);

    this.time.delayedCall(1200, () => this.emitRoundOver(accuracy));
  }

  private emitRoundOver(accuracy: number) {
    const st = this.score;
    this.bus.toUi.emit('roundOver', {
      score: st.score,
      hits: st.hits,
      misses: st.misses,
      totalThrows: st.totalThrows,
      accuracy,
      bestCombo: st.bestCombo,
      stressReleased: 100 - st.stressLevel,
      achievement: getAchievementForScore(st.score),
      difficulty: this.setup.difficulty,
      timestamp: new Date().toISOString(),
      durationMs: Math.round(this.time.now - this.startedAt),
      throws: st.throws,
      targetHits: { ...this.targetHits },
      targetsFaced: [...this.targetsFaced],
    });
  }

  private cleanup() {
    this.unsubscribers.forEach((u) => u());
    this.unsubscribers = [];
    this.falcons?.destroy();
    this.input.keyboard?.removeAllListeners();
    soundEngine.stopMusic();
  }
}
