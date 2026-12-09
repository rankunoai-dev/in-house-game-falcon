import Phaser from 'phaser';
import { WeaponId } from '../../types/game';
import { weaponTextureKey } from '../weapons/weaponTextures';

interface EffectOptions {
  lite: boolean;
  reducedMotion: boolean;
}

const RAINBOW = [0xf472b6, 0x8b5cf6, 0x06b6d4, 0x22c55e, 0xfacc15, 0xf97316];
const CONFETTI = [0xffd166, 0xf05d5e, 0x1f7a86, 0xfff8e7, 0xf4a261, 0xe3b964];

/**
 * Cartoon impact effects with a live-particle budget, so slow devices and
 * "lite" quality never spawn more than they can handle.
 */
export class ImpactEffects {
  private live = 0;
  private readonly budget: number;

  constructor(
    private scene: Phaser.Scene,
    private s: number,
    private opts: EffectOptions
  ) {
    this.budget = opts.lite ? 50 : 160;
  }

  private scaleCount(n: number) {
    const base = this.opts.lite ? Math.ceil(n * 0.4) : n;
    return Math.max(0, Math.min(base, this.budget - this.live));
  }

  /** Irregular cartoon splat that fades away. */
  splat(x: number, y: number, color: number, size: number, depth: number, lifeMs = 1400) {
    const g = this.scene.add.graphics({ x, y }).setDepth(depth);
    const r = size * this.s;
    g.fillStyle(color, 0.95);
    g.fillCircle(0, 0, r);
    const blobs = 7;
    for (let i = 0; i < blobs; i++) {
      const a = (Math.PI * 2 * i) / blobs + Math.random() * 0.4;
      const d = r * (0.8 + Math.random() * 0.5);
      g.fillCircle(Math.cos(a) * d, Math.sin(a) * d, r * (0.25 + Math.random() * 0.25));
      // droplets
      g.fillCircle(Math.cos(a) * d * 1.6, Math.sin(a) * d * 1.6, r * 0.1);
    }
    // drip
    g.fillRoundedRect(-r * 0.15, 0, r * 0.3, r * 1.4, r * 0.15);
    g.fillStyle(0xffffff, 0.35);
    g.fillCircle(-r * 0.35, -r * 0.35, r * 0.22);
    g.setScale(0.2);
    this.scene.tweens.add({ targets: g, scale: 1, duration: 110, ease: 'Back.easeOut' });
    this.scene.tweens.add({
      targets: g,
      alpha: 0,
      delay: lifeMs,
      duration: 500,
      onComplete: () => g.destroy(),
    });
    return g;
  }

  /** Generic particle burst simulated with tweens. */
  burst(
    x: number,
    y: number,
    opts: {
      texture: string;
      colors: number[];
      count: number;
      speed: number;
      gravity?: number;
      life?: number;
      scale?: number;
      depth?: number;
      spin?: boolean;
    }
  ) {
    const n = this.scaleCount(opts.count);
    const life = opts.life ?? 700;
    for (let i = 0; i < n; i++) {
      const img = this.scene.add
        .image(x, y, opts.texture)
        .setTint(opts.colors[i % opts.colors.length])
        .setDepth(opts.depth ?? 55)
        .setScale((opts.scale ?? 0.6) * this.s * (0.6 + Math.random() * 0.8));
      const a = Math.random() * Math.PI * 2;
      const v = opts.speed * this.s * (0.4 + Math.random() * 0.8);
      const tx = x + Math.cos(a) * v;
      const ty = y + Math.sin(a) * v * 0.7 + (opts.gravity ?? 0) * this.s;
      this.live++;
      this.scene.tweens.add({
        targets: img,
        x: tx,
        duration: life,
        ease: 'Cubic.easeOut',
      });
      this.scene.tweens.add({
        targets: img,
        y: ty,
        alpha: 0,
        angle: opts.spin ? Phaser.Math.Between(-360, 360) : 0,
        duration: life,
        ease: opts.gravity ? 'Quad.easeIn' : 'Cubic.easeOut',
        onComplete: () => {
          img.destroy();
          this.live--;
        },
      });
    }
  }

  floatingText(x: number, y: number, text: string, color = '#FFD166', size = 30) {
    const t = this.scene.add
      .text(x, y, text, {
        fontFamily: 'Bangers, sans-serif',
        fontSize: `${size * this.s}px`,
        color,
        stroke: '#181B20',
        strokeThickness: 6 * this.s,
      })
      .setOrigin(0.5)
      .setDepth(70)
      .setScale(0.4);
    this.scene.tweens.add({ targets: t, scale: 1, duration: 160, ease: 'Back.easeOut' });
    this.scene.tweens.add({
      targets: t,
      y: y - 60 * this.s,
      alpha: 0,
      delay: 500,
      duration: 650,
      onComplete: () => t.destroy(),
    });
  }

  tomatoSplat(x: number, y: number, depth: number) {
    this.splat(x, y, 0xe53935, 24, depth);
    this.burst(x, y, { texture: 'p_dot', colors: [0xef4444, 0xb91c1c, 0x22c55e], count: 14, speed: 90, gravity: 60, scale: 0.55 });
  }

  goldenSplat(x: number, y: number, depth: number) {
    this.splat(x, y, 0xf8c537, 26, depth);
    this.confetti(x, y, 46);
    this.burst(x, y, { texture: 'p_star', colors: [0xffffff, 0xfde68a], count: 12, speed: 140, scale: 0.8, spin: true });
  }

  eggCrack(x: number, y: number, depth: number) {
    this.splat(x, y, 0xfacc15, 18, depth, 1600);
    // egg white rim
    const w = this.scene.add.graphics({ x, y }).setDepth(depth - 0.1);
    w.fillStyle(0xfffbeb, 0.95);
    w.fillEllipse(0, 4 * this.s, 54 * this.s, 40 * this.s);
    this.scene.tweens.add({ targets: w, alpha: 0, delay: 1500, duration: 500, onComplete: () => w.destroy() });
    this.burst(x, y, { texture: 'p_shell', colors: [0xffffff], count: 9, speed: 110, gravity: 90, scale: 1, spin: true });
  }

  /** Cow dung: brown splat, chunks and wobbly green stink lines. */
  dungSplat(x: number, y: number, depth: number) {
    this.splat(x, y, 0x6b3f17, 26, depth, 1700);
    this.burst(x, y, { texture: 'p_dot', colors: [0x6b3f17, 0x8b5a2b, 0x4a2a0e], count: 14, speed: 100, gravity: 120, scale: 0.6 });
    if (this.opts.reducedMotion) return;
    for (let i = 0; i < 3; i++) {
      const g = this.scene.add.graphics({ x: x + (i - 1) * 22 * this.s, y: y - 20 * this.s }).setDepth(depth + 1);
      g.lineStyle(4 * this.s, 0x84cc16, 0.9);
      g.beginPath();
      g.moveTo(0, 0);
      for (let k = 1; k <= 4; k++) g.lineTo((k % 2 ? 7 : -7) * this.s, -k * 10 * this.s);
      g.strokePath();
      this.scene.tweens.add({ targets: g, y: g.y - 50 * this.s, alpha: 0, delay: i * 120, duration: 1300, onComplete: () => g.destroy() });
    }
  }

  /** Mud: big brown splat with clumps flying off and dripping down. */
  mudSplash(x: number, y: number, depth: number) {
    this.splat(x, y, 0x6b4423, 28, depth, 1800);
    this.splat(x + 16 * this.s, y + 10 * this.s, 0x4a3018, 12, depth + 0.1, 1700);
    this.burst(x, y, { texture: 'p_dot', colors: [0x6b4423, 0x8b5e34, 0x3f2a14], count: 18, speed: 130, gravity: 160, scale: 0.7 });
  }

  paperPop(x: number, y: number) {
    this.burst(x, y, { texture: 'p_star', colors: [0xffffff, 0x93c5fd], count: 6, speed: 70, scale: 0.6 });
  }

  bounceBall(x: number, y: number, textureId: WeaponId, scale: number, dir: number) {
    const img = this.scene.add
      .image(x, y, weaponTextureKey(textureId))
      .setDepth(48)
      .setScale(scale);
    // squash on contact, then bounce away and drop to the floor
    this.scene.tweens.add({ targets: img, scaleX: scale * 1.4, scaleY: scale * 0.6, duration: 70, yoyo: true });
    this.scene.tweens.add({
      targets: img,
      x: x + dir * 120 * this.s,
      duration: 650,
      ease: 'Linear',
    });
    this.scene.tweens.add({
      targets: img,
      y: y - 60 * this.s,
      duration: 220,
      ease: 'Quad.easeOut',
      yoyo: false,
      onComplete: () => {
        this.scene.tweens.add({
          targets: img,
          y: y + 140 * this.s,
          angle: dir * 300,
          alpha: 0,
          duration: 430,
          ease: 'Quad.easeIn',
          onComplete: () => img.destroy(),
        });
      },
    });
  }

  powderCloud(x: number, y: number) {
    const n = this.opts.lite ? 6 : 14;
    for (let i = 0; i < n; i++) {
      const c = this.scene.add
        .image(x, y, 'p_dot')
        .setTint(RAINBOW[i % RAINBOW.length])
        .setAlpha(0.75)
        .setDepth(56)
        .setScale(1.2 * this.s);
      const a = (Math.PI * 2 * i) / n;
      this.scene.tweens.add({
        targets: c,
        x: x + Math.cos(a) * 70 * this.s,
        y: y + Math.sin(a) * 50 * this.s - 20 * this.s,
        scale: (5 + Math.random() * 3) * this.s,
        alpha: 0,
        duration: 1300,
        ease: 'Cubic.easeOut',
        onComplete: () => c.destroy(),
      });
    }
    this.burst(x, y, { texture: 'p_dot', colors: RAINBOW, count: 30, speed: 150, scale: 0.5 });
  }

  confetti(x: number, y: number, count = 40) {
    this.burst(x, y, {
      texture: 'p_confetti',
      colors: CONFETTI,
      count,
      speed: 220,
      gravity: 160,
      life: 1300,
      scale: 0.9,
      spin: true,
    });
  }

  stunStars(x: number, y: number) {
    const stars: Phaser.GameObjects.Image[] = [];
    for (let i = 0; i < 3; i++) {
      stars.push(this.scene.add.image(x, y, 'p_star').setTint(0xffd166).setDepth(57).setScale(0.6 * this.s));
    }
    const state = { a: 0 };
    this.scene.tweens.add({
      targets: state,
      a: Math.PI * 4,
      duration: 900,
      onUpdate: () => {
        stars.forEach((st, i) => {
          const ang = state.a + (i * Math.PI * 2) / 3;
          st.setPosition(x + Math.cos(ang) * 30 * this.s, y + Math.sin(ang) * 8 * this.s);
        });
      },
      onComplete: () => stars.forEach((st) => st.destroy()),
    });
  }

  /** Decorative tomatoes raining behind the stall. Never affects scoring. */
  tomatoRain(width: number, fromY: number, toY: number, depth: number) {
    const n = this.opts.lite ? 8 : 22;
    for (let i = 0; i < n; i++) {
      const img = this.scene.add
        .image(Math.random() * width, fromY - Math.random() * 200 * this.s, weaponTextureKey(Math.random() < 0.12 ? 'golden_tomato' : 'tomato'))
        .setDepth(depth)
        .setScale((0.5 + Math.random() * 0.4) * this.s)
        .setAlpha(0.9);
      this.scene.tweens.add({
        targets: img,
        y: toY,
        angle: Phaser.Math.Between(-200, 200),
        duration: 1300 + Math.random() * 900,
        delay: Math.random() * 700,
        ease: 'Quad.easeIn',
        onComplete: () => {
          this.splat(img.x, toY, 0xe53935, 10, depth, 500);
          img.destroy();
        },
      });
    }
  }

  shake(intensity = 0.006, duration = 140) {
    if (this.opts.reducedMotion) return;
    this.scene.cameras.main.shake(duration, intensity);
  }
}
