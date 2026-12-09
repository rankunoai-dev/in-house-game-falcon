import Phaser from 'phaser';
import { StallLayout } from './layout';

/**
 * Paints the carnival stall into canvas textures (gradients, stripes, gold trim)
 * and adds the few animated pieces (bulbs, wall clock, bunting sway).
 */

export const PALETTE = {
  tealDeep: '#0B3A47',
  teal: '#0F5563',
  tealLight: '#1F7A86',
  coral: '#F05D5E',
  coralDark: '#C7414A',
  gold: '#E3B964',
  goldLight: '#F6DFA0',
  goldDark: '#A9822F',
  yellow: '#FFD166',
  cream: '#FFF8E7',
  charcoal: '#181B20',
  orange: '#F4A261',
};

const OUTLINE = PALETTE.charcoal;

type Ctx = CanvasRenderingContext2D;

function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function goldGradient(ctx: Ctx, x0: number, y0: number, x1: number, y1: number) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, PALETTE.goldLight);
  g.addColorStop(0.45, PALETTE.gold);
  g.addColorStop(0.55, PALETTE.goldDark);
  g.addColorStop(1, PALETTE.gold);
  return g;
}

function makeCanvas(scene: Phaser.Scene, key: string, w: number, h: number) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, Math.ceil(w), Math.ceil(h));
  if (!tex) throw new Error(`Could not create canvas texture ${key}`);
  return tex;
}

/** Subtle hand-painted grain so flat fills don't look like vector clip-art. */
function paintGrain(ctx: Ctx, x: number, y: number, w: number, h: number, alpha: number, density = 0.0016) {
  const count = Math.floor(w * h * density);
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
    const r = Math.random() * 2.2 + 0.4;
    ctx.fillRect(x + Math.random() * w, y + Math.random() * h, r, r);
  }
}

// ---------------------------------------------------------------------------
// Back layer: sky, back wall, posters, booth floor, aisle
// ---------------------------------------------------------------------------
export function paintBackLayer(scene: Phaser.Scene, L: StallLayout, lite: boolean) {
  const tex = makeCanvas(scene, 'stall_back', L.W, L.H);
  const ctx = tex.getContext();
  const { W, H, s } = L;

  // Night carnival sky
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#10161D');
  sky.addColorStop(0.45, '#0E2A33');
  sky.addColorStop(1, '#14191F');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Distant fairground glow
  const glow = ctx.createRadialGradient(W / 2, L.roofY, 10, W / 2, L.roofY, W * 0.7);
  glow.addColorStop(0, 'rgba(244,162,97,0.25)');
  glow.addColorStop(1, 'rgba(244,162,97,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Stars
  for (let i = 0; i < (lite ? 30 : 70); i++) {
    ctx.fillStyle = `rgba(255,248,231,${0.2 + Math.random() * 0.5})`;
    ctx.beginPath();
    ctx.arc(Math.random() * W, Math.random() * L.roofY * 0.9, Math.random() * 1.6 + 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Back wall inside the booth
  const wallTop = L.canopyBottom - 6 * s;
  const wallX = L.stallLeft + 18 * s;
  const wallW = L.stallW - 36 * s;
  const wallH = L.floorY - wallTop;
  const wall = ctx.createLinearGradient(0, wallTop, 0, L.floorY);
  wall.addColorStop(0, PALETTE.tealDeep);
  wall.addColorStop(1, PALETTE.teal);
  ctx.fillStyle = wall;
  ctx.fillRect(wallX, wallTop, wallW, wallH);

  // Damask-ish diamond pattern
  ctx.save();
  ctx.beginPath();
  ctx.rect(wallX, wallTop, wallW, wallH);
  ctx.clip();
  ctx.strokeStyle = 'rgba(227,185,100,0.12)';
  ctx.lineWidth = 2 * s;
  const step = 46 * s;
  for (let x = wallX - wallH; x < wallX + wallW + wallH; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, wallTop);
    ctx.lineTo(x + wallH, L.floorY);
    ctx.moveTo(x + wallH, wallTop);
    ctx.lineTo(x, L.floorY);
    ctx.stroke();
  }
  for (let x = wallX; x < wallX + wallW; x += step) {
    for (let y = wallTop + step / 2; y < L.floorY; y += step) {
      ctx.fillStyle = 'rgba(227,185,100,0.16)';
      ctx.beginPath();
      ctx.arc(x + step / 2, y, 3 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (!lite) paintGrain(ctx, wallX, wallTop, wallW, wallH, 0.035);
  // Vignette at the top of the wall (canopy shadow)
  const shade = ctx.createLinearGradient(0, wallTop, 0, wallTop + 60 * s);
  shade.addColorStop(0, 'rgba(0,0,0,0.45)');
  shade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(wallX, wallTop, wallW, 60 * s);
  ctx.restore();

  // Hanging banners on the back wall
  const banners = L.portrait
    ? [{ text: 'TEAM FALCONRISE', x: 0.5 }]
    : [
        { text: 'TEAM FALCONRISE', x: 0.3 },
        { text: 'RU CARNIVAL 2026', x: 0.7 },
      ];
  for (const b of banners) {
    paintPennantBanner(ctx, L.stallLeft + L.stallW * b.x, wallTop + 22 * s, b.text, s);
  }

  // Office humour poster (crooked)
  ctx.save();
  const px = L.stallLeft + L.stallW * (L.portrait ? 0.14 : 0.1);
  const py = wallTop + (L.portrait ? 90 : 70) * s;
  ctx.translate(px, py);
  ctx.rotate(-0.07);
  ctx.fillStyle = PALETTE.cream;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3 * s;
  rr(ctx, -38 * s, -48 * s, 76 * s, 96 * s, 6 * s);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.coral;
  ctx.fillRect(-30 * s, -40 * s, 60 * s, 46 * s);
  ctx.fillStyle = PALETTE.cream;
  ctx.font = `bold ${22 * s}px Bangers, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('☀', 0, -9 * s);
  ctx.fillStyle = OUTLINE;
  ctx.font = `bold ${11 * s}px Bangers, sans-serif`;
  ctx.fillText('SYNERGY', 0, 22 * s);
  ctx.font = `${8 * s}px Fredoka, sans-serif`;
  ctx.fillText('(whatever', 0, 33 * s);
  ctx.fillText('that means)', 0, 42 * s);
  ctx.restore();

  // Booth floor (target platform)
  const floorTop = L.panelTopY - 6 * s;
  const fl = ctx.createLinearGradient(0, floorTop, 0, L.panelBottomY);
  fl.addColorStop(0, '#7A4B2A');
  fl.addColorStop(1, '#4A2C18');
  ctx.fillStyle = fl;
  ctx.fillRect(wallX, floorTop, wallW, L.panelBottomY - floorTop);

  // Aisle between booth and the throwing counter: perspective boards
  const aisleTop = L.panelBottomY;
  const aisleBottom = L.counterTopY;
  const aisle = ctx.createLinearGradient(0, aisleTop, 0, aisleBottom);
  aisle.addColorStop(0, '#3B2A1E');
  aisle.addColorStop(1, '#6B4A2F');
  ctx.fillStyle = aisle;
  ctx.fillRect(0, aisleTop, W, aisleBottom - aisleTop + 2);
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 2 * s;
  const vanishX = W / 2;
  for (let i = -12; i <= 12; i++) {
    ctx.beginPath();
    ctx.moveTo(vanishX + i * 40 * s, aisleTop);
    ctx.lineTo(vanishX + i * 120 * s, aisleBottom);
    ctx.stroke();
  }
  for (let j = 1; j < 7; j++) {
    const t = j / 7;
    const y = aisleTop + (aisleBottom - aisleTop) * t * t;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  // Red carpet runner
  ctx.fillStyle = 'rgba(199,65,74,0.75)';
  ctx.beginPath();
  ctx.moveTo(vanishX - 60 * s, aisleTop);
  ctx.lineTo(vanishX + 60 * s, aisleTop);
  ctx.lineTo(vanishX + 170 * s, aisleBottom);
  ctx.lineTo(vanishX - 170 * s, aisleBottom);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3 * s;
  ctx.stroke();

  tex.refresh();
  return tex;
}

function paintPennantBanner(ctx: Ctx, cx: number, y: number, text: string, s: number) {
  ctx.save();
  ctx.font = `${20 * s}px Bangers, sans-serif`;
  const w = Math.max(150 * s, ctx.measureText(text).width + 40 * s);
  const h = 34 * s;
  ctx.fillStyle = PALETTE.coral;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, y);
  ctx.lineTo(cx + w / 2, y);
  ctx.lineTo(cx + w / 2 - 12 * s, y + h / 2);
  ctx.lineTo(cx + w / 2, y + h);
  ctx.lineTo(cx - w / 2, y + h);
  ctx.lineTo(cx - w / 2 + 12 * s, y + h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.cream;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, y + h / 2 + 1 * s);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Front booth layer: posts, canopy, booth panel (in front of the target)
// ---------------------------------------------------------------------------
export function paintFrontLayer(scene: Phaser.Scene, L: StallLayout, lite: boolean) {
  const tex = makeCanvas(scene, 'stall_front', L.W, L.H);
  const ctx = tex.getContext();
  const { s } = L;

  // Posts
  const postW = 22 * s;
  for (const x of [L.stallLeft + 6 * s, L.stallRight - 6 * s - postW]) {
    ctx.fillStyle = goldGradient(ctx, x, 0, x + postW, 0);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3 * s;
    rr(ctx, x, L.roofY, postW, L.panelBottomY - L.roofY, 6 * s);
    ctx.fill();
    ctx.stroke();
    // Spiral stripe
    ctx.save();
    rr(ctx, x, L.roofY, postW, L.panelBottomY - L.roofY, 6 * s);
    ctx.clip();
    ctx.strokeStyle = 'rgba(240,93,94,0.75)';
    ctx.lineWidth = 6 * s;
    for (let y = L.roofY - 40 * s; y < L.panelBottomY; y += 28 * s) {
      ctx.beginPath();
      ctx.moveTo(x - 4 * s, y);
      ctx.lineTo(x + postW + 4 * s, y + 18 * s);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Booth panel in front of the target (target can hide behind it)
  const px = L.stallLeft + 18 * s;
  const pw = L.stallW - 36 * s;
  const py = L.panelTopY;
  const ph = L.panelBottomY - L.panelTopY;
  ctx.save();
  rr(ctx, px, py, pw, ph, 6 * s);
  ctx.clip();
  const stripeW = 34 * s;
  for (let x = px, i = 0; x < px + pw; x += stripeW, i++) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.cream : PALETTE.coral;
    ctx.fillRect(x, py, stripeW, ph);
  }
  const panelShade = ctx.createLinearGradient(0, py, 0, py + ph);
  panelShade.addColorStop(0, 'rgba(255,255,255,0.18)');
  panelShade.addColorStop(1, 'rgba(0,0,0,0.25)');
  ctx.fillStyle = panelShade;
  ctx.fillRect(px, py, pw, ph);
  ctx.restore();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3 * s;
  rr(ctx, px, py, pw, ph, 6 * s);
  ctx.stroke();
  // Gold rail on top of the panel
  ctx.fillStyle = goldGradient(ctx, 0, py - 8 * s, 0, py + 4 * s);
  rr(ctx, px - 6 * s, py - 8 * s, pw + 12 * s, 12 * s, 6 * s);
  ctx.fill();
  ctx.stroke();
  // Panel plaque
  ctx.font = `${13 * s}px Bangers, sans-serif`;
  const plaque = 'NO REAL TOMATOES WERE HARMED';
  const plW = ctx.measureText(plaque).width + 26 * s;
  ctx.fillStyle = PALETTE.charcoal;
  rr(ctx, L.W / 2 - plW / 2, py + ph / 2 - 11 * s, plW, 22 * s, 11 * s);
  ctx.fill();
  ctx.fillStyle = PALETTE.yellow;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(plaque, L.W / 2, py + ph / 2 + 1 * s);

  // Canopy: striped awning with scalloped edge
  const cTop = L.roofY;
  const cBottom = L.canopyBottom;
  const cx0 = L.stallLeft - 10 * s;
  const cw = L.stallW + 20 * s;
  const scallops = Math.max(8, Math.round(cw / (64 * s)));
  const scW = cw / scallops;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx0 + 20 * s, cTop);
  ctx.lineTo(cx0 + cw - 20 * s, cTop);
  ctx.lineTo(cx0 + cw, cBottom - 18 * s);
  for (let i = scallops - 1; i >= 0; i--) {
    const sx = cx0 + i * scW;
    ctx.quadraticCurveTo(sx + scW / 2, cBottom + 14 * s, sx, cBottom - 18 * s);
  }
  ctx.closePath();
  ctx.clip();
  for (let i = 0; i < scallops; i++) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.coral : PALETTE.cream;
    ctx.fillRect(cx0 + i * scW, cTop, scW + 1, cBottom - cTop + 20 * s);
  }
  const canopyShade = ctx.createLinearGradient(0, cTop, 0, cBottom + 14 * s);
  canopyShade.addColorStop(0, 'rgba(255,255,255,0.25)');
  canopyShade.addColorStop(0.6, 'rgba(0,0,0,0)');
  canopyShade.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = canopyShade;
  ctx.fillRect(cx0, cTop, cw, cBottom - cTop + 20 * s);
  if (!lite) paintGrain(ctx, cx0, cTop, cw, cBottom - cTop + 20 * s, 0.04, 0.002);
  ctx.restore();
  // Canopy outline + gold trim band
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.5 * s;
  ctx.beginPath();
  ctx.moveTo(cx0 + cw, cBottom - 18 * s);
  for (let i = scallops - 1; i >= 0; i--) {
    const sx = cx0 + i * scW;
    ctx.quadraticCurveTo(sx + scW / 2, cBottom + 14 * s, sx, cBottom - 18 * s);
  }
  ctx.stroke();
  ctx.fillStyle = goldGradient(ctx, 0, cTop - 10 * s, 0, cTop + 12 * s);
  rr(ctx, cx0 + 8 * s, cTop - 10 * s, cw - 16 * s, 20 * s, 8 * s);
  ctx.fill();
  ctx.stroke();

  tex.refresh();
  return tex;
}

// ---------------------------------------------------------------------------
// Throwing counter (closest to the player)
// ---------------------------------------------------------------------------
export function paintCounterLayer(scene: Phaser.Scene, L: StallLayout) {
  const h = L.H - L.counterTopY;
  const tex = makeCanvas(scene, 'stall_counter', L.W, h + 4);
  const ctx = tex.getContext();
  const { s, W } = L;

  // Counter top surface
  ctx.fillStyle = goldGradient(ctx, 0, 0, 0, 18 * s);
  ctx.fillRect(0, 0, W, 18 * s);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3 * s;
  ctx.strokeRect(-4, 0, W + 8, 18 * s);

  // Counter front
  const front = ctx.createLinearGradient(0, 18 * s, 0, h);
  front.addColorStop(0, PALETTE.teal);
  front.addColorStop(1, PALETTE.tealDeep);
  ctx.fillStyle = front;
  ctx.fillRect(0, 18 * s, W, h);
  // Gold inset frames
  const frames = L.portrait ? 2 : 3;
  const fw = (W - 40 * s) / frames;
  for (let i = 0; i < frames; i++) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2.5 * s;
    rr(ctx, 20 * s + i * fw + 8 * s, 32 * s, fw - 16 * s, h - 46 * s, 10 * s);
    ctx.stroke();
  }
  ctx.font = `${Math.min(30 * s, h * 0.28)}px Bangers, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,248,231,0.92)';
  ctx.fillText('FALCONRISE ★ THROWING COUNTER', W / 2, 18 * s + (h - 18 * s) / 2);

  tex.refresh();
  return tex;
}

// ---------------------------------------------------------------------------
// Animated pieces
// ---------------------------------------------------------------------------
export function addBulbs(scene: Phaser.Scene, L: StallLayout, animate: boolean) {
  const { s } = L;
  if (!scene.textures.exists('bulb')) {
    const g = scene.make.graphics({}, false);
    g.fillStyle(0xfff3c4, 0.35);
    g.fillCircle(16, 16, 16);
    g.fillStyle(0xffe08a, 1);
    g.fillCircle(16, 16, 7);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(14, 14, 2.5);
    g.generateTexture('bulb', 32, 32);
    g.destroy();
  }
  const bulbs: Phaser.GameObjects.Image[] = [];
  const y = L.roofY;
  const count = Math.max(8, Math.round(L.stallW / (46 * s)));
  for (let i = 0; i <= count; i++) {
    const x = L.stallLeft + (L.stallW * i) / count;
    const b = scene.add.image(x, y, 'bulb').setScale(0.9 * s).setDepth(33);
    bulbs.push(b);
  }
  // Posts get bulbs too
  for (const x of [L.stallLeft + 17 * s, L.stallRight - 17 * s]) {
    for (let yy = L.roofY + 60 * s; yy < L.panelTopY; yy += 52 * s) {
      bulbs.push(scene.add.image(x, yy, 'bulb').setScale(0.75 * s).setDepth(33));
    }
  }
  if (animate) {
    // Gentle chase, slow enough to never read as flashing.
    bulbs.forEach((b, i) => {
      scene.tweens.add({
        targets: b,
        alpha: { from: 1, to: 0.55 },
        duration: 900,
        delay: (i % 6) * 150,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    });
  }
  return bulbs;
}

export function addSign(scene: Phaser.Scene, L: StallLayout, animate: boolean) {
  const { s } = L;
  const c = scene.add.container(L.W / 2, L.signY).setDepth(34);
  const w = Math.min(380 * s, L.stallW * 0.5);
  const h = 70 * s;
  const g = scene.add.graphics();
  g.fillStyle(0x181b20, 1);
  g.fillRoundedRect(-w / 2 - 6 * s, -h / 2 - 6 * s, w + 12 * s, h + 12 * s, 18 * s);
  g.fillStyle(0xe3b964, 1);
  g.fillRoundedRect(-w / 2, -h / 2, w, h, 14 * s);
  g.fillStyle(0x0b3a47, 1);
  g.fillRoundedRect(-w / 2 + 6 * s, -h / 2 + 6 * s, w - 12 * s, h - 12 * s, 10 * s);
  // Sign legs onto the canopy
  g.fillStyle(0xa9822f, 1);
  g.fillRect(-w / 3, h / 2 + 4 * s, 8 * s, L.roofY - L.signY - h / 2);
  g.fillRect(w / 3 - 8 * s, h / 2 + 4 * s, 8 * s, L.roofY - L.signY - h / 2);
  const fontSize = Math.min(52 * s, w / 6);
  const title = scene.add
    .text(0, -2 * s, 'BHAD-ASS!', {
      fontFamily: 'Bangers, sans-serif',
      fontSize: `${fontSize}px`,
      color: '#FFD166',
      stroke: '#181B20',
      strokeThickness: 6 * s,
    })
    .setOrigin(0.5)
    .setShadow(0, 4 * s, '#C7414A', 0, true, true);
  c.add([g, title]);
  if (animate) {
    scene.tweens.add({ targets: title, scale: 1.04, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }
  return c;
}

/** A wall clock stuck on MONDAY whose hands spin with deadline panic. */
export function addWallClock(scene: Phaser.Scene, L: StallLayout, animate: boolean) {
  const { s } = L;
  const x = L.stallLeft + L.stallW * (L.portrait ? 0.86 : 0.9);
  const y = L.canopyBottom + (L.portrait ? 90 : 70) * s;
  const c = scene.add.container(x, y).setDepth(4);
  const face = scene.add.graphics();
  face.fillStyle(0xfff8e7, 1);
  face.lineStyle(4 * s, 0x181b20, 1);
  face.fillCircle(0, 0, 30 * s);
  face.strokeCircle(0, 0, 30 * s);
  face.lineStyle(3 * s, 0xe3b964, 1);
  face.strokeCircle(0, 0, 25 * s);
  const label = scene.add
    .text(0, 44 * s, 'MONDAY', { fontFamily: 'Bangers, sans-serif', fontSize: `${13 * s}px`, color: '#FFD166' })
    .setOrigin(0.5);
  const minute = scene.add.rectangle(0, 0, 3 * s, 22 * s, 0x181b20).setOrigin(0.5, 1);
  const hour = scene.add.rectangle(0, 0, 4 * s, 14 * s, 0xf05d5e).setOrigin(0.5, 1);
  c.add([face, label, hour, minute]);
  if (animate) {
    scene.tweens.add({ targets: minute, angle: 360, duration: 3000, repeat: -1 });
    scene.tweens.add({ targets: hour, angle: 360, duration: 36000, repeat: -1 });
  }
  return { container: c, minute, hour };
}

/** Bunting between the posts, just under the canopy. */
export function addBunting(scene: Phaser.Scene, L: StallLayout, animate: boolean) {
  const { s } = L;
  const g = scene.add.graphics().setDepth(3);
  const y0 = L.canopyBottom + 8 * s;
  const colors = [0xf05d5e, 0xffd166, 0x1f7a86, 0xf4a261, 0xfff8e7];
  const n = Math.max(10, Math.round(L.stallW / (40 * s)));
  g.lineStyle(2 * s, 0x181b20, 0.8);
  g.beginPath();
  for (let i = 0; i <= n; i++) {
    const x = L.stallLeft + 20 * s + ((L.stallW - 40 * s) * i) / n;
    const sag = Math.sin((i / n) * Math.PI) * 18 * s;
    if (i === 0) g.moveTo(x, y0 + sag);
    else g.lineTo(x, y0 + sag);
  }
  g.strokePath();
  for (let i = 0; i < n; i++) {
    const x = L.stallLeft + 20 * s + ((L.stallW - 40 * s) * (i + 0.5)) / n;
    const sag = Math.sin(((i + 0.5) / n) * Math.PI) * 18 * s;
    g.fillStyle(colors[i % colors.length], 1);
    g.fillTriangle(x - 12 * s, y0 + sag, x + 12 * s, y0 + sag, x, y0 + sag + 24 * s);
    g.lineStyle(1.5 * s, 0x181b20, 0.7);
    g.strokeTriangle(x - 12 * s, y0 + sag, x + 12 * s, y0 + sag, x, y0 + sag + 24 * s);
  }
  if (animate) {
    scene.tweens.add({ targets: g, y: 3 * s, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }
  return g;
}
