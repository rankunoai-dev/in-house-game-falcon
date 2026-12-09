import Phaser from 'phaser';
import { StallLayout } from '../environment/layout';

export type FalconMood = 'celebrate' | 'laugh' | 'shock' | 'cover_eyes' | 'fall_over' | 'argue';
type Who = 'mastermind' | 'chaos';

const OUT = 0x181b20;

interface Bird {
  who: Who;
  root: Phaser.GameObjects.Container;
  head: Phaser.GameObjects.Container;
  eyes: Phaser.GameObjects.Graphics;
  wingL: Phaser.GameObjects.Container;
  wingR: Phaser.GameObjects.Container;
  shades: Phaser.GameObjects.Graphics;
  card: Phaser.GameObjects.Container;
  cardText: Phaser.GameObjects.Text;
  bubble: Phaser.GameObjects.Container;
  bubbleText: Phaser.GameObjects.Text;
  bubbleTimer?: Phaser.Time.TimerEvent;
  baseX: number;
  baseY: number;
  busy: boolean;
}

/**
 * The two rooftop falcons.
 *  - Mastermind (teal): sarcastic commentator with expressive eyebrows.
 *  - Chaos Agent (coral, rounder): over-excited, huge eyes, flaps at everything.
 */
export class FalconMascots {
  private birds: Record<Who, Bird>;
  private idleTimer?: Phaser.Time.TimerEvent;
  private readonly s: number;

  constructor(
    private scene: Phaser.Scene,
    L: StallLayout,
    private reducedMotion: boolean
  ) {
    this.s = L.s;
    this.birds = {
      mastermind: this.buildBird('mastermind', L.falconLeftX, L.roofY - 4 * L.s, L),
      chaos: this.buildBird('chaos', L.falconRightX, L.roofY - 4 * L.s, L),
    };
    this.startIdleLoop();
  }

  // ------------------------------------------------------------- construction
  private buildBird(who: Who, x: number, y: number, L: StallLayout): Bird {
    const sc = this.scene;
    const m = who === 'mastermind';
    const bodyCol = m ? 0x0f766e : 0xf05d5e;
    const wingCol = m ? 0x115e59 : 0xc7414a;
    const headCol = m ? 0x14b8a6 : 0xf4a261;
    const bellyCol = m ? 0xfff8e7 : 0xffe08a;

    const root = sc.add.container(x, y).setDepth(36).setScale(this.s);

    const tail = sc.add.graphics();
    tail.fillStyle(wingCol, 1);
    tail.lineStyle(3, OUT, 1);
    tail.fillTriangle(-14, -6, 14, -6, 0, 14);
    tail.strokeTriangle(-14, -6, 14, -6, 0, 14);

    const body = sc.add.graphics();
    body.fillStyle(bodyCol, 1);
    body.lineStyle(3.5, OUT, 1);
    if (m) {
      body.fillEllipse(0, -30, 50, 60);
      body.strokeEllipse(0, -30, 50, 60);
    } else {
      body.fillEllipse(0, -28, 62, 58);
      body.strokeEllipse(0, -28, 62, 58);
    }
    body.fillStyle(bellyCol, 1);
    body.fillEllipse(0, -22, m ? 28 : 38, m ? 38 : 36);
    // feather chevrons on the belly
    body.lineStyle(2, m ? 0x99d5c9 : 0xf4a261, 1);
    for (let i = 0; i < 3; i++) {
      const yy = -32 + i * 9;
      body.lineBetween(-6, yy, 0, yy + 4);
      body.lineBetween(0, yy + 4, 6, yy);
    }
    // talons gripping the canopy
    body.fillStyle(0xf59e0b, 1);
    body.lineStyle(2.5, OUT, 1);
    for (const fx of [-10, 10]) {
      body.fillRoundedRect(fx - 6, -4, 12, 8, 3);
      body.strokeRoundedRect(fx - 6, -4, 12, 8, 3);
    }

    const wing = (side: -1 | 1) => {
      const c = sc.add.container(side * (m ? 22 : 28), -40);
      const g = sc.add.graphics();
      g.fillStyle(wingCol, 1);
      g.lineStyle(3, OUT, 1);
      g.fillEllipse(side * 4, 14, 18, 36);
      g.strokeEllipse(side * 4, 14, 18, 36);
      g.lineStyle(2, OUT, 0.5);
      g.lineBetween(side * 2, 6, side * 6, 28);
      c.add(g);
      return c;
    };
    const wingL = wing(-1);
    const wingR = wing(1);

    const head = sc.add.container(0, m ? -66 : -62);
    const hg = sc.add.graphics();
    hg.fillStyle(headCol, 1);
    hg.lineStyle(3.5, OUT, 1);
    hg.fillCircle(0, 0, m ? 24 : 27);
    hg.strokeCircle(0, 0, m ? 24 : 27);
    // crest
    hg.fillStyle(m ? 0xe3b964 : 0xffd166, 1);
    if (m) {
      hg.fillTriangle(-8, -20, 0, -38, 6, -20);
      hg.strokeTriangle(-8, -20, 0, -38, 6, -20);
      hg.fillTriangle(2, -21, 12, -33, 13, -16);
      hg.strokeTriangle(2, -21, 12, -33, 13, -16);
    } else {
      for (const [a, b, c] of [
        [-12, -6, 0],
        [-2, 6, 12],
      ]) {
        hg.fillTriangle(a, -22, b, -42, c, -22);
        hg.strokeTriangle(a, -22, b, -42, c, -22);
      }
    }
    // beak
    hg.fillStyle(0xf59e0b, 1);
    hg.lineStyle(3, OUT, 1);
    if (m) {
      hg.fillTriangle(-7, 4, 9, 4, 3, 16);
      hg.strokeTriangle(-7, 4, 9, 4, 3, 16);
    } else {
      hg.fillTriangle(-8, 5, 8, 5, 0, 13);
      hg.strokeTriangle(-8, 5, 8, 5, 0, 13);
      hg.fillStyle(0xd97706, 1);
      hg.fillTriangle(-6, 14, 6, 14, 0, 20);
      hg.strokeTriangle(-6, 14, 6, 14, 0, 20);
    }
    const eyes = sc.add.graphics();
    const shades = sc.add.graphics();
    shades.fillStyle(OUT, 1);
    shades.fillRoundedRect(-21, -10, 18, 12, 4);
    shades.fillRoundedRect(3, -10, 18, 12, 4);
    shades.lineStyle(2, m ? 0xe3b964 : 0x22d3ee, 1);
    shades.strokeRoundedRect(-21, -10, 18, 12, 4);
    shades.strokeRoundedRect(3, -10, 18, 12, 4);
    shades.lineBetween(-3, -5, 3, -5);
    shades.fillStyle(0xffffff, 0.6);
    shades.fillRect(-18, -8, 5, 2);
    shades.fillRect(6, -8, 5, 2);
    shades.setVisible(false);
    head.add([hg, eyes, shades]);

    const card = sc.add.container(m ? 30 : -30, -26).setVisible(false);
    const cg = sc.add.graphics();
    cg.fillStyle(0xfff8e7, 1);
    cg.lineStyle(2.5, OUT, 1);
    cg.fillRoundedRect(-18, -14, 36, 26, 4);
    cg.strokeRoundedRect(-18, -14, 36, 26, 4);
    cg.fillStyle(0xa9822f, 1);
    cg.fillRect(-2, 12, 4, 12);
    const cardText = sc.add
      .text(0, -1, '10', { fontFamily: 'Bangers, sans-serif', fontSize: '17px', color: '#C7414A' })
      .setOrigin(0.5);
    card.add([cg, cardText]);

    root.add([tail, wingL, wingR, body, head, card]);

    // Speech bubble beside the bird, pointing at it
    // Bubble fits between the bird and the centre line so both can talk at once.
    const bw = Math.min(230 * this.s, Math.abs(L.W / 2 - x) - 20 * this.s);
    const bh = 56 * this.s;
    const bx = m ? x + 34 * this.s + bw / 2 : x - 34 * this.s - bw / 2;
    const by = y - 62 * this.s;
    const bubble = sc.add.container(bx, by).setDepth(60).setVisible(false);
    const bg = sc.add.graphics();
    bg.fillStyle(0xfff8e7, 0.98);
    bg.lineStyle(3 * this.s, OUT, 1);
    bg.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 14 * this.s);
    bg.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, 14 * this.s);
    const tx = m ? -bw / 2 : bw / 2;
    const dir = m ? -1 : 1;
    bg.fillTriangle(tx, -8 * this.s, tx, 8 * this.s, tx + dir * 14 * this.s, 4 * this.s);
    bg.lineBetween(tx + dir * 14 * this.s, 4 * this.s, tx, -8 * this.s);
    bg.lineBetween(tx + dir * 14 * this.s, 4 * this.s, tx, 8 * this.s);
    const nameTag = sc.add
      .text(-bw / 2 + 10 * this.s, -bh / 2 - 9 * this.s, m ? 'THE MASTERMIND' : 'THE CHAOS AGENT', {
        fontFamily: 'Bangers, sans-serif',
        fontSize: `${12 * this.s}px`,
        color: m ? '#14B8A6' : '#F05D5E',
        backgroundColor: '#181B20',
        padding: { x: 5 * this.s, y: 1 * this.s },
      })
      .setOrigin(0, 0.5);
    const bubbleText = sc.add
      .text(0, 2 * this.s, '', {
        fontFamily: 'Fredoka, sans-serif',
        fontSize: `${15 * this.s}px`,
        fontStyle: 'bold',
        color: '#181B20',
        align: 'center',
        wordWrap: { width: bw - 18 * this.s },
      })
      .setOrigin(0.5);
    bubble.add([bg, nameTag, bubbleText]);

    const bird: Bird = { who, root, head, eyes, wingL, wingR, shades, card, cardText, bubble, bubbleText, baseX: x, baseY: y, busy: false };
    this.drawEyes(bird, 'open');
    return bird;
  }

  private drawEyes(b: Bird, mode: 'open' | 'closed' | 'wide' | 'laugh' | 'side') {
    const g = b.eyes;
    const m = b.who === 'mastermind';
    g.clear();
    g.lineStyle(3, OUT, 1);
    if (mode === 'closed' || mode === 'laugh') {
      for (const sx of [-10, 10]) {
        g.beginPath();
        if (mode === 'laugh') g.arc(sx, -2, 6, Math.PI * 1.1, Math.PI * 1.9);
        else g.arc(sx, -6, 6, Math.PI * 0.1, Math.PI * 0.9);
        g.strokePath();
      }
    } else {
      const r = m ? (mode === 'wide' ? 8 : 6.5) : mode === 'wide' ? 11 : 9;
      const look = mode === 'side' ? (m ? 3 : -3) : 0;
      g.fillStyle(0xffffff, 1);
      g.fillCircle(-10, -4, r);
      g.strokeCircle(-10, -4, r);
      g.fillCircle(10, -4, r);
      g.strokeCircle(10, -4, r);
      g.fillStyle(OUT, 1);
      const pr = mode === 'wide' ? 2.5 : m ? 3.2 : 4;
      g.fillCircle(-9 + look, -3, pr);
      g.fillCircle(11 + look, -3, pr);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(-10 + look, -5, 1.3);
      g.fillCircle(10 + look, -5, 1.3);
    }
    if (m) {
      // sarcastic eyebrows: one raised
      g.lineStyle(3.5, OUT, 1);
      if (mode === 'wide') {
        g.lineBetween(-18, -18, -4, -20);
        g.lineBetween(4, -20, 18, -18);
      } else {
        g.lineBetween(-18, -13, -4, -11);
        g.lineBetween(4, -14, 18, -19);
      }
    }
  }

  // ------------------------------------------------------------- idle life
  private startIdleLoop() {
    this.idleTimer = this.scene.time.addEvent({
      delay: 2600,
      loop: true,
      callback: () => {
        for (const b of Object.values(this.birds)) {
          if (b.busy) continue;
          this.drawEyes(b, 'closed');
          this.scene.time.delayedCall(130, () => !b.busy && this.drawEyes(b, 'open'));
        }
        if (this.reducedMotion) return;
        const roll = Math.random();
        if (roll < 0.25) this.lookAtEachOther();
        else if (roll < 0.45) this.flap(this.birds.chaos, 2);
        else if (roll < 0.55) this.headShake(this.birds.mastermind);
      },
    });
  }

  lookAtEachOther() {
    for (const b of Object.values(this.birds)) {
      if (b.busy) continue;
      this.drawEyes(b, 'side');
      this.scene.tweens.add({ targets: b.head, angle: b.who === 'mastermind' ? 10 : -10, duration: 200, yoyo: true, hold: 700 });
      this.scene.time.delayedCall(1100, () => !b.busy && this.drawEyes(b, 'open'));
    }
  }

  private flap(b: Bird, times: number) {
    this.scene.tweens.add({ targets: b.wingL, angle: 55, duration: 90, yoyo: true, repeat: times * 2 - 1 });
    this.scene.tweens.add({ targets: b.wingR, angle: -55, duration: 90, yoyo: true, repeat: times * 2 - 1 });
  }

  private headShake(b: Bird) {
    this.scene.tweens.add({ targets: b.head, angle: { from: -12, to: 12 }, duration: 120, yoyo: true, repeat: 2, onComplete: () => b.head.setAngle(0) });
  }

  private hop(b: Bird, times = 1) {
    this.scene.tweens.killTweensOf(b.root);
    b.root.setPosition(b.baseX, b.baseY).setAngle(0);
    this.scene.tweens.add({ targets: b.root, y: b.baseY - 10 * this.s, duration: 130, yoyo: true, repeat: times - 1, ease: 'Quad.easeOut' });
  }

  // ------------------------------------------------------------- public API
  say(who: Who, message: string, durationMs = 2300) {
    const b = this.birds[who];
    b.bubbleText.setText(message);
    b.bubble.setVisible(true).setScale(0.6);
    this.scene.tweens.add({ targets: b.bubble, scale: 1, duration: 170, ease: 'Back.easeOut' });
    if (!this.reducedMotion) this.hop(b);
    b.bubbleTimer?.remove(false);
    b.bubbleTimer = this.scene.time.delayedCall(durationMs, () => b.bubble.setVisible(false));
  }

  react(mood: FalconMood) {
    const { mastermind: m, chaos: c } = this.birds;
    if (mood === 'celebrate') {
      for (const b of [m, c]) {
        b.shades.setVisible(true);
        this.drawEyes(b, 'laugh');
        this.flap(b, 3);
        if (!this.reducedMotion) this.hop(b, 3);
      }
      this.scene.time.delayedCall(2600, () => {
        for (const b of [m, c]) {
          b.shades.setVisible(false);
          this.drawEyes(b, 'open');
        }
      });
    } else if (mood === 'laugh') {
      // Chaos laughs at the miss; Mastermind facepalms
      c.busy = true;
      this.drawEyes(c, 'laugh');
      this.scene.tweens.add({
        targets: c.root,
        angle: { from: -14, to: 14 },
        duration: 100,
        yoyo: true,
        repeat: 4,
        onComplete: () => {
          c.root.setAngle(0);
          c.busy = false;
          this.drawEyes(c, 'open');
        },
      });
      this.scene.tweens.add({ targets: m.wingR, angle: -140, duration: 160, yoyo: true, hold: 500 });
    } else if (mood === 'shock') {
      for (const b of [m, c]) {
        b.busy = true;
        this.drawEyes(b, 'wide');
        this.scene.time.delayedCall(900, () => {
          b.busy = false;
          this.drawEyes(b, 'open');
        });
      }
      this.flap(c, 3);
      if (!this.reducedMotion) this.hop(c, 2);
    } else if (mood === 'cover_eyes') {
      c.busy = true;
      this.drawEyes(c, 'closed');
      this.scene.tweens.add({ targets: c.wingL, angle: 150, duration: 160, yoyo: true, hold: 700 });
      this.scene.tweens.add({
        targets: c.wingR,
        angle: -150,
        duration: 160,
        yoyo: true,
        hold: 700,
        onComplete: () => {
          c.busy = false;
          this.drawEyes(c, 'open');
        },
      });
    } else if (mood === 'fall_over') {
      if (this.reducedMotion) {
        this.react('shock');
        return;
      }
      c.busy = true;
      this.drawEyes(c, 'wide');
      this.scene.tweens.add({
        targets: c.root,
        angle: -95,
        y: c.baseY + 6 * this.s,
        duration: 380,
        ease: 'Bounce.easeOut',
        hold: 700,
        yoyo: true,
        onComplete: () => {
          c.busy = false;
          c.root.setAngle(0).setPosition(c.baseX, c.baseY);
          this.drawEyes(c, 'open');
        },
      });
    } else if (mood === 'argue') {
      this.lookAtEachOther();
      this.flap(c, 2);
    }
  }

  showScorecards(a: string, b: string, ms = 2200) {
    const { mastermind: m, chaos: c } = this.birds;
    m.cardText.setText(a);
    c.cardText.setText(b);
    for (const bird of [m, c]) {
      bird.card.setVisible(true).setScale(0.3);
      this.scene.tweens.add({ targets: bird.card, scale: 1, duration: 180, ease: 'Back.easeOut' });
    }
    this.scene.time.delayedCall(ms, () => {
      m.card.setVisible(false);
      c.card.setVisible(false);
    });
  }

  /** World position the Chaos Agent "accidentally" drops a tomato from. */
  dropPoint(): { x: number; y: number } {
    const c = this.birds.chaos;
    this.flap(c, 2);
    return { x: c.baseX - 20 * this.s, y: c.baseY - 30 * this.s };
  }

  destroy() {
    this.idleTimer?.remove(false);
    for (const b of Object.values(this.birds)) b.bubbleTimer?.remove(false);
  }
}
