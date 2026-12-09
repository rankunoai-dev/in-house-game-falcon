import Phaser from 'phaser';
import { CharacterProfile, CharacterState } from '../../types/game';
import { TargetPose } from '../physics/ballistics';

type Expression = 'idle' | 'nervous' | 'shocked' | 'smug' | 'dizzy' | 'happy' | 'sad' | 'confused' | 'squint';

const OUT = 0x181b20;
const hex = (c: string) => Phaser.Display.Color.HexStringToColor(c).color;
const darken = (c: number, amt: number) => Phaser.Display.Color.ValueToColor(c).darken(amt).color;

/**
 * A cartoon target (or spectator) built from simple vector parts so every limb
 * can squash, stretch and react. Rig units: feet at (0,0), head centre at (0,-150).
 */
export class CartoonTarget {
  readonly root: Phaser.GameObjects.Container;
  private rig: Phaser.GameObjects.Container;
  private legs: Phaser.GameObjects.Container;
  private torso: Phaser.GameObjects.Container;
  private head: Phaser.GameObjects.Container;
  private armL: Phaser.GameObjects.Container;
  private armR: Phaser.GameObjects.Container;
  private face: Phaser.GameObjects.Graphics;
  private headFx: Phaser.GameObjects.Container;
  private torsoFx: Phaser.GameObjects.Container;
  private accessories: Phaser.GameObjects.Container;
  private emote: Phaser.GameObjects.Text;
  private bubble: Phaser.GameObjects.Container;
  private bubbleText: Phaser.GameObjects.Text;
  private bubbleBg: Phaser.GameObjects.Graphics;
  private nameTag?: Phaser.GameObjects.Text;
  private readonly s: number;
  private bubbleTimer?: Phaser.Time.TimerEvent;
  private mask?: Phaser.GameObjects.Image;
  private quirkTween?: Phaser.Tweens.Tween;
  /** A face photo covers the cartoon face, so cartoon hair/eyes are not drawn. */
  private photoFace = false;

  state: CharacterState = 'idle';
  private expression: Expression = 'idle';
  private patrolDir = 1;
  private pauseUntil = 0;
  readonly baseY: number;
  readonly unit: number;

  constructor(
    private scene: Phaser.Scene,
    readonly profile: CharacterProfile,
    x: number,
    y: number,
    s: number,
    private boundsMin: number,
    private boundsMax: number,
    private reducedMotion: boolean,
    baseScale = 1,
    depth = 20
  ) {
    this.unit = s * baseScale;
    this.s = s;
    this.baseY = y;
    this.root = scene.add.container(x, y).setDepth(depth);
    this.rig = scene.add.container(0, 0).setScale(this.unit);

    const shadow = scene.add.ellipse(0, 2, 90, 18, 0x000000, 0.28);
    this.legs = scene.add.container(0, 0);
    this.torso = scene.add.container(0, -40);
    this.armL = scene.add.container(-36, -106);
    this.armR = scene.add.container(36, -106);
    this.head = scene.add.container(0, -118);
    this.face = scene.add.graphics();
    this.headFx = scene.add.container(0, 0);
    this.torsoFx = scene.add.container(0, 0);
    this.accessories = scene.add.container(0, 0);

    this.drawLegs();
    this.drawTorso();
    this.drawArm(this.armL, -1);
    this.drawArm(this.armR, 1);
    this.drawFace('idle');
    this.head.add([this.face, this.headFx]);
    this.torso.add(this.torsoFx);

    this.emote = scene.add
      .text(46, -200, '', { fontFamily: 'Bangers, sans-serif', fontSize: '34px', color: '#FFD166', stroke: '#181B20', strokeThickness: 6 })
      .setOrigin(0.5);

    this.rig.add([shadow, this.legs, this.armL, this.torso, this.armR, this.head, this.accessories, this.emote]);
    this.root.add(this.rig);

    // Speech bubble lives outside the rig so its text stays readable at any scale.
    this.bubble = scene.add.container(0, -212 * this.unit).setVisible(false);
    const bw = 230 * s;
    const bg = (this.bubbleBg = scene.add.graphics());
    this.bubbleText = scene.add
      .text(0, 0, '', {
        fontFamily: 'Fredoka, sans-serif',
        fontSize: `${14 * s}px`,
        fontStyle: 'bold',
        color: '#181B20',
        align: 'center',
        wordWrap: { width: bw - 16 * s },
      })
      .setOrigin(0.5);
    this.bubble.add([bg, this.bubbleText]);
    this.drawBubble(46 * s);
    this.root.add(this.bubble);
  }

  // ------------------------------------------------------------------ drawing
  private drawLegs() {
    const g = this.scene.add.graphics();
    const pants = 0x2b2f3a;
    g.fillStyle(pants, 1);
    g.lineStyle(3.5, OUT, 1);
    g.fillRoundedRect(-24, -44, 18, 40, 6);
    g.strokeRoundedRect(-24, -44, 18, 40, 6);
    g.fillRoundedRect(6, -44, 18, 40, 6);
    g.strokeRoundedRect(6, -44, 18, 40, 6);
    g.fillStyle(0xfff8e7, 1);
    g.fillEllipse(-17, -4, 30, 12);
    g.strokeEllipse(-17, -4, 30, 12);
    g.fillEllipse(17, -4, 30, 12);
    g.strokeEllipse(17, -4, 30, 12);
    g.fillStyle(hex(this.profile.jacketColor), 1);
    g.fillRect(-30, -6, 26, 4);
    g.fillRect(4, -6, 26, 4);
    this.legs.add(g);
  }

  private drawTorso() {
    const p = this.profile;
    const jacket = hex(p.jacketColor);
    const accent = hex(p.accentColor);
    const g = this.scene.add.graphics();
    // Torso spans y -80..0 in torso space (rig -120..-40)
    g.lineStyle(3.5, OUT, 1);
    if (p.outfit === 'hoodie') {
      // hood bunched behind neck
      g.fillStyle(darken(jacket, 12), 1);
      g.fillEllipse(0, -78, 64, 22);
      g.strokeEllipse(0, -78, 64, 22);
    }
    g.fillStyle(jacket, 1);
    g.fillRoundedRect(-38, -80, 76, 84, 22);
    g.strokeRoundedRect(-38, -80, 76, 84, 22);
    // side shading
    g.fillStyle(darken(jacket, 10), 1);
    g.fillRoundedRect(18, -74, 16, 74, 10);

    if (p.outfit === 'hoodie') {
      g.fillStyle(darken(jacket, 8), 1);
      g.fillRoundedRect(-24, -26, 48, 22, 8);
      g.strokeRoundedRect(-24, -26, 48, 22, 8);
      g.lineStyle(2.5, 0xfff8e7, 1);
      g.lineBetween(-8, -74, -10, -52);
      g.lineBetween(8, -74, 10, -52);
    } else {
      // lapels over an inner shirt
      g.fillStyle(accent, 1);
      g.fillTriangle(-16, -80, 16, -80, 0, -36);
      g.lineStyle(3, OUT, 1);
      g.strokeTriangle(-16, -80, 16, -80, 0, -36);
      g.fillStyle(darken(jacket, 15), 1);
      g.fillTriangle(-16, -80, -4, -46, -24, -62);
      g.fillTriangle(16, -80, 4, -46, 24, -62);
      g.lineStyle(2, OUT, 0.6);
      g.lineBetween(0, -36, 0, 0);
    }

    // Bullseye badge (the "centre" target zone)
    g.fillStyle(0xfff8e7, 1);
    g.lineStyle(2.5, OUT, 1);
    g.fillCircle(0, -40, 15);
    g.strokeCircle(0, -40, 15);
    g.fillStyle(0xf05d5e, 1);
    g.fillCircle(0, -40, 10);
    g.fillStyle(0xfff8e7, 1);
    g.fillCircle(0, -40, 5);
    g.fillStyle(0xf05d5e, 1);
    g.fillCircle(0, -40, 2.4);

    const nameTag = this.scene.add
      .text(0, -12, this.profile.name.toUpperCase(), {
        fontFamily: 'Bangers, sans-serif',
        fontSize: '15px',
        color: '#FFF8E7',
        stroke: '#181B20',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    this.torso.add([g, nameTag]);
  }

  private drawArm(arm: Phaser.GameObjects.Container, side: -1 | 1) {
    const g = this.scene.add.graphics();
    const jacket = hex(this.profile.jacketColor);
    g.fillStyle(jacket, 1);
    g.lineStyle(3.5, OUT, 1);
    g.fillRoundedRect(-8, -4, 16, 48, 8);
    g.strokeRoundedRect(-8, -4, 16, 48, 8);
    g.fillStyle(hex(this.profile.skinTone), 1);
    g.fillCircle(0, 48, 9);
    g.strokeCircle(0, 48, 9);
    arm.add(g);
    if (this.profile.id === 'anubhav' && side === 1) {
      const cup = this.scene.add.graphics();
      cup.fillStyle(0xfff8e7, 1);
      cup.lineStyle(3, OUT, 1);
      cup.fillRoundedRect(2, 36, 18, 22, 4);
      cup.strokeRoundedRect(2, 36, 18, 22, 4);
      cup.fillStyle(0x0f5563, 1);
      cup.fillRect(3, 44, 16, 6);
      cup.lineStyle(2, 0xfff8e7, 0.7);
      cup.beginPath();
      cup.arc(11, 28, 4, Math.PI, 0);
      cup.strokePath();
      arm.add(cup);
    }
    arm.setAngle(side * 8);
  }

  private drawFace(expr: Expression) {
    this.expression = expr;
    const g = this.face;
    const p = this.profile;
    g.clear();
    const skin = hex(p.skinTone);
    const hair = hex(p.hairColor);
    const cy = -32; // head centre in head space

    // ears
    g.fillStyle(skin, 1);
    g.lineStyle(3.5, OUT, 1);
    g.fillCircle(-40, cy + 4, 9);
    g.strokeCircle(-40, cy + 4, 9);
    g.fillCircle(40, cy + 4, 9);
    g.strokeCircle(40, cy + 4, 9);
    // oversized head
    g.fillCircle(0, cy, 40);
    g.strokeCircle(0, cy, 40);
    if (this.photoFace) return;
    // cheeks
    g.fillStyle(0xf28b82, expr === 'happy' || expr === 'smug' ? 0.55 : 0.3);
    g.fillCircle(-24, cy + 12, 7);
    g.fillCircle(24, cy + 12, 7);

    // hair
    g.fillStyle(hair, 1);
    g.lineStyle(3, OUT, 1);
    switch (p.hairStyle) {
      case 'spiky':
        for (const [a, b, c] of [
          [-36, -12, -26],
          [-22, -2, -10],
          [-6, 12, 4],
          [8, 26, 18],
          [22, 38, 30],
        ]) {
          g.fillTriangle(a, cy - 18, b, cy - 54, c + 8, cy - 22);
        }
        g.fillEllipse(0, cy - 26, 74, 26);
        break;
      case 'swoop':
        g.fillEllipse(-4, cy - 28, 80, 30);
        g.fillTriangle(-30, cy - 34, 34, cy - 50, 40, cy - 18);
        break;
      case 'curly':
        for (let i = -3; i <= 3; i++) g.fillCircle(i * 11, cy - 32 - (3 - Math.abs(i)) * 2, 12);
        break;
      case 'glasses':
        g.fillEllipse(0, cy - 30, 76, 26);
        g.fillRect(-36, cy - 30, 8, 18);
        g.fillRect(28, cy - 30, 8, 18);
        break;
      case 'beanie': {
        const beanie = 0x0f766e;
        g.fillStyle(beanie, 1);
        g.fillEllipse(0, cy - 28, 84, 46);
        g.strokeEllipse(0, cy - 28, 84, 46);
        g.fillStyle(0xfff8e7, 1);
        g.fillRoundedRect(-42, cy - 22, 84, 12, 6);
        g.strokeRoundedRect(-42, cy - 22, 84, 12, 6);
        g.fillStyle(0xffd166, 1);
        g.fillCircle(0, cy - 54, 8);
        g.strokeCircle(0, cy - 54, 8);
        break;
      }
    }

    // eyes
    const ex = 15;
    const ey = cy - 2;
    g.lineStyle(3, OUT, 1);
    if (expr === 'dizzy') {
      for (const sx of [-ex, ex]) {
        g.lineBetween(sx - 6, ey - 6, sx + 6, ey + 6);
        g.lineBetween(sx - 6, ey + 6, sx + 6, ey - 6);
      }
    } else if (expr === 'happy') {
      for (const sx of [-ex, ex]) {
        g.beginPath();
        g.arc(sx, ey + 3, 7, Math.PI * 1.1, Math.PI * 1.9);
        g.strokePath();
      }
    } else if (expr === 'squint') {
      g.lineBetween(-ex - 7, ey, -ex + 7, ey);
      g.lineBetween(ex - 7, ey, ex + 7, ey);
    } else {
      const r = expr === 'shocked' ? 10 : expr === 'nervous' ? 8 : 7.5;
      g.fillStyle(0xffffff, 1);
      g.fillCircle(-ex, ey, r);
      g.strokeCircle(-ex, ey, r);
      g.fillCircle(ex, ey, r);
      g.strokeCircle(ex, ey, r);
      const look = expr === 'smug' ? 2 : 0;
      const pr = expr === 'shocked' ? 3 : 4;
      g.fillStyle(OUT, 1);
      g.fillCircle(-ex + look, ey + 1, pr);
      g.fillCircle(ex + look, ey + 1, pr);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(-ex + look - 1.5, ey - 1.5, 1.3);
      g.fillCircle(ex + look - 1.5, ey - 1.5, 1.3);
      if (expr === 'smug') {
        // half-lidded
        g.fillStyle(skin, 1);
        g.fillRect(-ex - 9, ey - 10, 18, 8);
        g.fillRect(ex - 9, ey - 10, 18, 8);
        g.lineBetween(-ex - 8, ey - 2, -ex + 8, ey - 2);
        g.lineBetween(ex - 8, ey - 2, ex + 8, ey - 2);
      }
    }

    // eyebrows
    g.lineStyle(3.5, OUT, 1);
    const browY = ey - 14;
    if (expr === 'shocked') {
      g.lineBetween(-ex - 8, browY - 6, -ex + 6, browY - 8);
      g.lineBetween(ex - 6, browY - 8, ex + 8, browY - 6);
    } else if (expr === 'nervous' || expr === 'sad') {
      g.lineBetween(-ex - 8, browY + 1, -ex + 6, browY - 4);
      g.lineBetween(ex - 6, browY - 4, ex + 8, browY + 1);
    } else if (expr === 'smug' || expr === 'confused') {
      g.lineBetween(-ex - 8, browY - 4, -ex + 6, browY - 1);
      g.lineBetween(ex - 6, browY - 6, ex + 8, browY - 9);
    } else {
      g.lineBetween(-ex - 7, browY - 2, -ex + 6, browY - 3);
      g.lineBetween(ex - 6, browY - 3, ex + 7, browY - 2);
    }

    // glasses (Rajat's outfit)
    if (p.hairStyle === 'glasses') {
      g.lineStyle(3, OUT, 1);
      g.strokeRoundedRect(-ex - 11, ey - 9, 22, 18, 5);
      g.strokeRoundedRect(ex - 11, ey - 9, 22, 18, 5);
      g.lineBetween(-ex + 11, ey - 2, ex - 11, ey - 2);
    }

    // nose
    g.lineStyle(2.5, darken(skin, 25), 1);
    g.beginPath();
    g.arc(0, cy + 8, 4, -0.2, Math.PI + 0.2, false);
    g.strokePath();

    // mouth
    const my = cy + 20;
    g.lineStyle(3.5, OUT, 1);
    switch (expr) {
      case 'shocked':
        g.fillStyle(0x7f1d1d, 1);
        g.fillEllipse(0, my + 2, 16, 20);
        g.strokeEllipse(0, my + 2, 16, 20);
        break;
      case 'nervous':
        g.fillStyle(0xffffff, 1);
        g.fillRoundedRect(-13, my - 5, 26, 11, 4);
        g.strokeRoundedRect(-13, my - 5, 26, 11, 4);
        g.lineStyle(1.5, OUT, 1);
        for (let i = -6; i <= 6; i += 6) g.lineBetween(i, my - 5, i, my + 6);
        break;
      case 'happy':
        g.fillStyle(0x7f1d1d, 1);
        g.slice(0, my - 4, 15, 0, Math.PI, false);
        g.fillPath();
        g.strokePath();
        break;
      case 'smug':
        g.beginPath();
        g.arc(6, my - 4, 11, 0.3, Math.PI - 0.6, false);
        g.strokePath();
        break;
      case 'sad':
        g.beginPath();
        g.arc(0, my + 8, 10, Math.PI + 0.3, -0.3, false);
        g.strokePath();
        break;
      case 'confused':
        g.lineBetween(-10, my, -3, my - 3);
        g.lineBetween(-3, my - 3, 4, my + 1);
        g.lineBetween(4, my + 1, 11, my - 2);
        break;
      case 'dizzy':
        g.fillStyle(0xf87171, 1);
        g.fillEllipse(4, my + 4, 10, 8);
        g.beginPath();
        g.arc(0, my - 2, 9, 0.2, Math.PI - 0.2, false);
        g.strokePath();
        break;
      default:
        g.beginPath();
        g.arc(0, my - 6, 11, 0.35, Math.PI - 0.35, false);
        g.strokePath();
    }
  }

  // ---------------------------------------------------------------- mask
  /** Applies an approved, pre-cropped circular paper mask over the cartoon face. */
  /** Photo face (or approved mask) over the cartoon face. `band` adds the paper-mask elastic. */
  applyCustomMask(textureKey: string | null, band = true) {
    this.mask?.destroy();
    this.mask = undefined;
    if (!textureKey || !this.scene.textures.exists(textureKey)) {
      if (this.photoFace) {
        this.photoFace = false;
        this.drawFace(this.expression);
      }
      return;
    }
    const strap = this.scene.add.graphics();
    if (band) {
      // Elastic band behind the mask
      strap.lineStyle(3, 0xfff8e7, 1);
      strap.lineBetween(-46, -34, 46, -34);
    }
    this.head.addAt(strap, 1);
    const size = band ? 96 : 104;
    if (this.photoFace !== !band) {
      this.photoFace = !band;
      this.drawFace(this.expression);
    }
    this.mask = this.scene.add.image(0, -32, textureKey).setDisplaySize(size, size);
    // above face, below splat fx
    this.head.addAt(this.mask, 2);
    this.mask.once('destroy', () => strap.destroy());
  }

  // ---------------------------------------------------------------- pose / hitbox
  pose(): TargetPose {
    return {
      x: this.root.x,
      y: this.root.y,
      scaleX: this.root.scaleX,
      scaleY: this.root.scaleY,
      rotation: this.root.rotation,
      s: this.unit,
    };
  }

  get busy() {
    return !['idle', 'nervous', 'overconfident', 'taunting'].includes(this.state);
  }

  // ---------------------------------------------------------------- per-frame
  update(time: number, dtSec: number, moveSpeed: number, allowMove: boolean) {
    if (this.busy) return;
    const paused = !allowMove || time < this.pauseUntil;
    if (!this.reducedMotion) {
      const bob = Math.sin(time * 0.006) * 3 * this.unit;
      this.root.y = this.baseY + bob;
      // Idle quirks animate the head while paused, so only sway while walking.
      if (!paused) this.head.setAngle(Math.sin(time * 0.0035) * 4);
    }
    if (paused) return;
    this.root.x += this.patrolDir * moveSpeed * this.unit * dtSec;
    if (this.root.x >= this.boundsMax) {
      this.root.x = this.boundsMax;
      this.patrolDir = -1;
    } else if (this.root.x <= this.boundsMin) {
      this.root.x = this.boundsMin;
      this.patrolDir = 1;
    }
    // swinging arms while walking
    if (!this.reducedMotion) {
      const swing = Math.sin(time * 0.012) * 14;
      this.armL.setAngle(-8 + swing);
      this.armR.setAngle(8 - swing);
    }
  }

  pauseFor(now: number, ms: number) {
    this.pauseUntil = now + ms;
  }

  flipDirection() {
    this.patrolDir *= -1;
  }

  // ---------------------------------------------------------------- reactions
  private resetLimbs() {
    this.scene.tweens.killTweensOf([this.armL, this.armR, this.head, this.legs, this.torso]);
    this.armL.setAngle(-8);
    this.armR.setAngle(8);
    this.head.setAngle(0).setPosition(0, -118);
    this.legs.setScale(1);
    this.torso.setScale(1).setAngle(0);
  }

  setExpression(expr: Expression) {
    if (this.expression !== expr) this.drawFace(expr);
  }

  /** Bubble grows with the text, anchored at its tail so long catchphrases stay above the head. */
  private bubbleWidth = 0;

  private drawBubble(height: number) {
    const s = this.s;
    const bw = this.bubbleWidth || 230 * s;
    const bg = this.bubbleBg;
    bg.clear();
    bg.fillStyle(0xffffff, 0.97);
    bg.lineStyle(3 * s, OUT, 1);
    bg.fillRoundedRect(-bw / 2, -height, bw, height, 14 * s);
    bg.strokeRoundedRect(-bw / 2, -height, bw, height, 14 * s);
    bg.fillTriangle(-10 * s, -1, 10 * s, -1, 0, 12 * s);
    this.bubbleText.setY(-height / 2);
  }

  /** Big name label that walks with the target, so everyone knows who is in the hot seat. */
  showNameTag(fontPx = 30) {
    if (this.nameTag) return;
    const s = this.s;
    this.nameTag = this.scene.add
      .text(0, -214 * this.unit, this.profile.name.toUpperCase(), {
        fontFamily: 'Bangers, sans-serif',
        fontSize: `${fontPx * s}px`,
        color: '#FFD166',
        stroke: '#181B20',
        strokeThickness: (fontPx / 4.3) * s,
        align: 'center',
      })
      .setOrigin(0.5, 1)
      .setLetterSpacing(1.5 * s);
    this.root.add(this.nameTag);
    // The speech bubble sits above the name.
    this.bubble.setY(-214 * this.unit - 40 * s);
  }

  say(text: string, ms = 1700, big = false) {
    const wide = big ? 330 : 230;
    this.bubbleText
      .setText(text)
      .setFontSize(`${(big ? 24 : 14) * this.s}px`)
      .setColor(big ? '#B3261E' : '#181B20')
      .setWordWrapWidth((wide - 20) * this.s);
    this.bubbleWidth = wide * this.s;
    this.drawBubble(Math.max(46 * this.s, this.bubbleText.height + 18 * this.s));
    this.bubble.setVisible(true).setScale(0.6);
    this.scene.tweens.add({ targets: this.bubble, scale: 1, duration: 160, ease: 'Back.easeOut' });
    this.bubbleTimer?.remove(false);
    this.bubbleTimer = this.scene.time.delayedCall(ms, () => this.bubble.setVisible(false));
  }

  showEmote(symbol: string, ms = 600) {
    this.emote.setText(symbol).setAlpha(1).setScale(0.4);
    this.scene.tweens.add({ targets: this.emote, scale: 1, duration: 140, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: this.emote, alpha: 0, delay: ms, duration: 200 });
  }

  /** "!" pop before a dodge: telegraphs the move so dodges feel fair. */
  anticipate() {
    if (this.busy) return;
    this.state = 'anticipating';
    this.setExpression('shocked');
    this.showEmote('!', 350);
    this.scene.tweens.add({ targets: this.root, scaleY: 1.08, scaleX: 0.94, duration: 90, yoyo: true });
  }

  dodge(type: 'dodge_left' | 'dodge_right' | 'duck' | 'jump', distance: number, onDone?: () => void) {
    if (this.state === 'hit_stunned' || this.state === 'hiding') return;
    this.resetLimbs();
    this.scene.tweens.killTweensOf(this.root);
    this.state = type;
    this.setExpression('shocked');
    const finish = () => {
      this.recover();
      onDone?.();
    };

    if (type === 'duck') {
      this.armL.setAngle(150);
      this.armR.setAngle(-150);
      this.scene.tweens.add({
        targets: this.root,
        scaleY: 0.52,
        scaleX: 1.18,
        y: this.baseY,
        duration: 120,
        hold: 520,
        yoyo: true,
        ease: 'Quad.easeOut',
        onComplete: finish,
      });
    } else if (type === 'jump') {
      this.armL.setAngle(160);
      this.armR.setAngle(-160);
      this.legs.setScale(1, 0.7);
      this.scene.tweens.add({
        targets: this.root,
        y: this.baseY - 70 * this.unit,
        duration: 260,
        hold: 160,
        yoyo: true,
        ease: 'Quad.easeOut',
        onComplete: finish,
      });
    } else {
      const dir = type === 'dodge_left' ? -1 : 1;
      const tx = Phaser.Math.Clamp(this.root.x + dir * distance * this.unit, this.boundsMin, this.boundsMax);
      this.armL.setAngle(dir * 40);
      this.armR.setAngle(dir * 40);
      this.scene.tweens.add({
        targets: this.root,
        x: tx,
        angle: dir * 14,
        duration: 200,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          this.scene.tweens.add({ targets: this.root, angle: 0, duration: 260, delay: 260, onComplete: finish });
        },
      });
    }
  }

  celebrateDodge(taunt: string) {
    this.setExpression('smug');
    this.say(taunt);
    this.scene.tweens.add({
      targets: [this.armL, this.armR],
      angle: { from: -150, to: 150 },
      duration: 160,
      yoyo: true,
      repeat: 1,
      onComplete: () => this.resetLimbs(),
    });
  }

  celebrateMiss(taunt: string | null) {
    if (this.busy) return;
    this.state = 'celebrate_miss';
    this.setExpression(Math.random() < 0.5 ? 'happy' : 'smug');
    if (taunt) this.say(taunt);
    this.scene.tweens.add({
      targets: this.root,
      y: this.baseY - 16 * this.unit,
      duration: 130,
      yoyo: true,
      repeat: 1,
      onComplete: () => this.recover(),
    });
    this.scene.tweens.add({ targets: this.armR, angle: -140, duration: 150, yoyo: true, repeat: 1 });
  }

  /** Harmless cartoon impact. No injuries: just splats, stars and dignity loss. */
  impact(impactType: string, hitLocal: { x: number; y: number }, splatColor: number) {
    this.resetLimbs();
    this.scene.tweens.killTweensOf(this.root);
    this.root.setScale(1).setAngle(0);
    this.state = 'hit_stunned';
    const headHit = hitLocal.y < -110;

    const face: Record<string, Expression> = {
      splat: 'shocked',
      crack: 'confused',
      bounce: 'dizzy',
      powder: 'happy',
      notes: 'nervous',
      confetti: 'dizzy',
      dung: 'squint',
      mud: 'squint',
    };
    this.setExpression(face[impactType] ?? 'shocked');

    if (impactType === 'notes') {
      // notes handled by addStickyNotes
    } else if (impactType !== 'bounce') {
      this.addLocalSplat(hitLocal, splatColor, headHit);
    }

    // squash & stretch
    this.scene.tweens.add({ targets: this.root, scaleX: 1.22, scaleY: 0.8, duration: 80, yoyo: true, repeat: 1 });

    let recoverDelay = 1000;
    if (impactType === 'bounce') {
      // spin round and return to normal (soft ball / paper)
      this.scene.tweens.add({ targets: this.rig, angle: 360, duration: 520, ease: 'Cubic.easeOut', onComplete: () => this.rig.setAngle(0) });
    } else if (impactType === 'splat' || impactType === 'confetti') {
      // freeze, then wipe the face with an arm
      this.scene.time.delayedCall(420, () => {
        if (this.state !== 'hit_stunned') return;
        this.scene.tweens.add({ targets: this.armR, angle: -165, duration: 140, yoyo: true, repeat: 1 });
      });
      recoverDelay = 1150;
    } else if (impactType === 'dung') {
      // hold nose (arm to face), shudder
      this.scene.tweens.add({ targets: this.armR, angle: -150, duration: 160 });
      this.scene.tweens.add({ targets: this.rig, x: { from: -4, to: 4 }, duration: 60, yoyo: true, repeat: 5, onComplete: () => this.rig.setX(0) });
      this.showEmote('🤢', 900);
      recoverDelay = 1300;
    } else if (impactType === 'mud') {
      // spit, then wipe the mud off the face with both arms
      this.showEmote('🐄', 900);
      this.scene.time.delayedCall(380, () => {
        if (this.state !== 'hit_stunned') return;
        this.scene.tweens.add({ targets: this.armR, angle: -165, duration: 140, yoyo: true, repeat: 1 });
        this.scene.tweens.add({ targets: this.armL, angle: 165, duration: 140, yoyo: true, repeat: 1, delay: 70 });
      });
      recoverDelay = 1300;
    } else if (impactType === 'crack') {
      // look down at outfit, shake head
      this.scene.tweens.add({ targets: this.head, angle: { from: -14, to: 14 }, duration: 110, yoyo: true, repeat: 3, delay: 250 });
      recoverDelay = 1200;
    }

    this.scene.time.delayedCall(recoverDelay, () => {
      if (this.state === 'hit_stunned') this.recover();
    });
    return headHit;
  }

  private addLocalSplat(hitLocal: { x: number; y: number }, color: number, onHead: boolean) {
    const container = onHead ? this.headFx : this.torsoFx;
    const ox = hitLocal.x;
    const oy = onHead ? hitLocal.y + 118 : hitLocal.y + 40;
    const g = this.scene.add.graphics({ x: ox, y: oy });
    g.fillStyle(color, 0.95);
    g.fillCircle(0, 0, 14);
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6 + Math.random() * 0.5;
      g.fillCircle(Math.cos(a) * 14, Math.sin(a) * 12, 6 + Math.random() * 4);
    }
    g.fillRoundedRect(-3, 0, 6, 22, 3);
    g.fillStyle(0xffffff, 0.35);
    g.fillCircle(-5, -5, 4);
    container.add(g);
    // Splats clear after a short while (also over an approved mask).
    this.scene.tweens.add({ targets: g, alpha: 0, delay: 1700, duration: 600, onComplete: () => g.destroy() });
  }

  addStickyNotes(phrases: string[]) {
    const colors = [0xfde047, 0xfb7185, 0x60a5fa, 0x86efac];
    const n = Math.min(3, phrases.length);
    for (let i = 0; i < n; i++) {
      const note = this.scene.add.container(Phaser.Math.Between(-26, 26), Phaser.Math.Between(-70, -18));
      const g = this.scene.add.graphics();
      g.fillStyle(colors[i % colors.length], 1);
      g.lineStyle(2, OUT, 1);
      g.fillRect(-24, -14, 48, 28);
      g.strokeRect(-24, -14, 48, 28);
      const t = this.scene.add
        .text(0, 0, phrases[i], { fontFamily: 'Space Grotesk, sans-serif', fontSize: '10px', fontStyle: 'bold', color: '#181B20', align: 'center', wordWrap: { width: 44 } })
        .setOrigin(0.5);
      note.add([g, t]);
      note.setAngle(Phaser.Math.Between(-16, 16)).setScale(0.2);
      this.torsoFx.add(note);
      this.scene.tweens.add({ targets: note, scale: 1, duration: 140, delay: i * 90, ease: 'Back.easeOut' });
      this.scene.tweens.add({ targets: note, alpha: 0, delay: 4200 + i * 200, duration: 500, onComplete: () => note.destroy() });
    }
  }

  /** Colour bomb: the target emerges wearing rainbow cartoon accessories. */
  addRainbowAccessories() {
    this.accessories.removeAll(true);
    const g = this.scene.add.graphics();
    const cols = [0xf472b6, 0xf97316, 0xfacc15, 0x22c55e, 0x06b6d4, 0x8b5cf6];
    // rainbow afro wig
    cols.forEach((c, i) => {
      g.fillStyle(c, 1);
      const a = Math.PI + (i / (cols.length - 1)) * Math.PI;
      g.fillCircle(Math.cos(a) * 40, -150 + Math.sin(a) * 40, 16);
    });
    // star sunglasses
    g.fillStyle(0xf472b6, 1);
    g.lineStyle(2.5, OUT, 1);
    g.fillRoundedRect(-30, -160, 24, 16, 6);
    g.strokeRoundedRect(-30, -160, 24, 16, 6);
    g.fillRoundedRect(6, -160, 24, 16, 6);
    g.strokeRoundedRect(6, -160, 24, 16, 6);
    // bow tie
    g.fillStyle(0x06b6d4, 1);
    g.fillTriangle(-16, -122, 0, -114, -16, -106);
    g.fillTriangle(16, -122, 0, -114, 16, -106);
    g.setAlpha(0);
    this.accessories.add(g);
    this.scene.tweens.add({ targets: g, alpha: 1, duration: 300, delay: 350 });
    this.scene.tweens.add({ targets: g, alpha: 0, delay: 4200, duration: 600, onComplete: () => g.destroy() });
  }

  hideBehindCounter(ms: number, onDone?: () => void) {
    if (this.busy) return;
    this.resetLimbs();
    this.state = 'hiding';
    this.setExpression('nervous');
    this.scene.tweens.add({
      targets: this.root,
      y: this.baseY + 150 * this.unit,
      duration: 220,
      hold: ms,
      yoyo: true,
      ease: 'Quad.easeIn',
      onComplete: () => {
        this.recover();
        onDone?.();
      },
    });
  }

  /** Per-character personality idle (only while the patrol is paused). */
  playIdleQuirk() {
    if (this.busy || this.reducedMotion) return;
    this.quirkTween?.stop();
    const id = this.profile.id;
    if (id === 'saurav') {
      this.setExpression('smug');
      this.head.setAngle(-6);
      this.scene.time.delayedCall(700, () => {
        if (this.busy) return;
        this.setExpression('nervous');
        this.showEmote('💧', 700);
        this.quirkTween = this.scene.tweens.add({ targets: this.head, angle: 18, duration: 180, yoyo: true, hold: 300 });
      });
    } else if (id === 'prakhar') {
      this.setExpression('happy');
      this.quirkTween = this.scene.tweens.add({ targets: this.torso, angle: { from: -10, to: 10 }, duration: 160, yoyo: true, repeat: 4 });
      this.scene.tweens.add({ targets: [this.armL, this.armR], angle: { from: -150, to: -110 }, duration: 160, yoyo: true, repeat: 4, onComplete: () => this.resetLimbs() });
    } else if (id === 'paramdeep') {
      this.setExpression('squint');
      this.quirkTween = this.scene.tweens.add({
        targets: this.head,
        x: { from: -6, to: 6 },
        duration: 260,
        yoyo: true,
        repeat: 2,
        onComplete: () => this.head.setX(0),
      });
      if (Math.random() < 0.5) this.scene.time.delayedCall(800, () => this.hideBehindCounter(350));
    } else if (id === 'rajat') {
      this.setExpression('squint');
      this.showEmote('∫dx', 800);
      this.armR.setAngle(-130);
      this.scene.time.delayedCall(900, () => {
        if (this.busy) return;
        this.setExpression('shocked');
        this.showEmote('!!', 500);
        this.quirkTween = this.scene.tweens.add({ targets: this.root, x: this.root.x + 4, duration: 40, yoyo: true, repeat: 6, onComplete: () => this.resetLimbs() });
      });
    } else if (id === 'anubhav') {
      this.setExpression('happy');
      this.quirkTween = this.scene.tweens.add({ targets: this.armR, angle: -120, duration: 380, yoyo: true, hold: 500, onComplete: () => this.setExpression('idle') });
      this.scene.time.delayedCall(420, () => this.showEmote('☕', 500));
    }
  }

  nervous() {
    if (this.busy) return;
    this.state = 'nervous';
    this.setExpression('nervous');
    this.showEmote('💧', 900);
    this.scene.tweens.add({ targets: this.rig, x: { from: -2, to: 2 }, duration: 50, yoyo: true, repeat: 8, onComplete: () => this.rig.setX(0) });
    this.scene.time.delayedCall(900, () => {
      if (this.state === 'nervous') this.recover();
    });
  }

  celebrate() {
    this.resetLimbs();
    this.state = 'victory';
    this.setExpression('happy');
    this.scene.tweens.add({ targets: this.root, y: this.baseY - 22 * this.unit, duration: 200, yoyo: true, repeat: 3, ease: 'Quad.easeOut' });
    this.scene.tweens.add({ targets: [this.armL, this.armR], angle: { from: -160, to: -120 }, duration: 200, yoyo: true, repeat: 3, onComplete: () => this.recover() });
  }

  /** Victory dance before the final throw ("False Confidence"). */
  falseConfidenceDance(ms: number) {
    this.resetLimbs();
    this.state = 'overconfident';
    this.setExpression('smug');
    this.say('Last throw? Main toh bach gaya!', ms);
    this.quirkTween = this.scene.tweens.add({ targets: this.torso, angle: { from: -12, to: 12 }, duration: 180, yoyo: true, repeat: Math.floor(ms / 360) });
    this.scene.tweens.add({
      targets: [this.armL, this.armR],
      angle: { from: -150, to: -100 },
      duration: 180,
      yoyo: true,
      repeat: Math.floor(ms / 360),
      onComplete: () => {
        this.resetLimbs();
        if (this.state === 'overconfident') this.state = 'idle';
      },
    });
  }

  defeat() {
    this.resetLimbs();
    this.scene.tweens.killTweensOf(this.root);
    this.state = 'defeat';
    this.setExpression('dizzy');
    this.scene.tweens.add({ targets: this.root, angle: 78, y: this.baseY + 20 * this.unit, duration: 520, ease: 'Bounce.easeOut' });
  }

  victory() {
    this.resetLimbs();
    this.state = 'victory';
    this.setExpression('happy');
    this.scene.tweens.add({ targets: this.torso, angle: { from: -12, to: 12 }, duration: 200, yoyo: true, repeat: -1 });
    this.scene.tweens.add({ targets: [this.armL, this.armR], angle: { from: -160, to: -110 }, duration: 200, yoyo: true, repeat: -1 });
  }

  recover() {
    if (!this.root.scene) return;
    this.resetLimbs();
    this.state = 'idle';
    this.root.setScale(1).setAngle(0);
    this.root.y = this.baseY;
    this.rig.setAngle(0);
    this.setExpression('idle');
  }

  destroy() {
    this.bubbleTimer?.remove(false);
    this.root.destroy(true);
  }
}
