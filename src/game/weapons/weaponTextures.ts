import Phaser from 'phaser';
import { WeaponId } from '../../types/game';

/** Procedurally painted throwables (64×64 textures, drawn once per game). */
export const WEAPON_TEX_SIZE = 64;
export const weaponTextureKey = (id: WeaponId) => `weapon_${id}`;

type Ctx = CanvasRenderingContext2D;
const OUT = '#181B20';

function shine(ctx: Ctx, x: number, y: number, r: number) {
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.ellipse(x, y, r * 0.32, r * 0.18, -0.6, 0, Math.PI * 2);
  ctx.fill();
}

function ball(ctx: Ctx, fill: string | CanvasGradient, r = 24) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(32, 34, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

const painters: Record<WeaponId, (ctx: Ctx) => void> = {
  tomato(ctx) {
    const g = ctx.createRadialGradient(24, 26, 4, 32, 34, 26);
    g.addColorStop(0, '#FF8A80');
    g.addColorStop(0.5, '#EF4444');
    g.addColorStop(1, '#B91C1C');
    ball(ctx, g, 23);
    // leafy crown
    ctx.fillStyle = '#22C55E';
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * 0.55;
      ctx.moveTo(32, 13);
      ctx.lineTo(32 + Math.cos(a) * 13, 13 + Math.sin(a) * 6 + 5);
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(32, 13, 8, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    shine(ctx, 23, 26, 20);
  },
  golden_tomato(ctx) {
    const g = ctx.createRadialGradient(24, 26, 3, 32, 34, 26);
    g.addColorStop(0, '#FFF7C2');
    g.addColorStop(0.45, '#F8C537');
    g.addColorStop(1, '#B7791F');
    ball(ctx, g, 23);
    ctx.fillStyle = '#FDE68A';
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(32, 13, 8, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // sparkles
    ctx.fillStyle = '#FFFFFF';
    for (const [x, y, r] of [
      [18, 22, 3],
      [44, 40, 2.5],
      [40, 22, 2],
    ]) {
      ctx.beginPath();
      ctx.moveTo(x, y - r * 2);
      ctx.lineTo(x + r * 0.6, y);
      ctx.lineTo(x, y + r * 2);
      ctx.lineTo(x - r * 0.6, y);
      ctx.closePath();
      ctx.fill();
    }
    shine(ctx, 23, 26, 20);
  },
  egg(ctx) {
    const g = ctx.createRadialGradient(26, 24, 3, 32, 34, 28);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(1, '#F1E3C6');
    ctx.fillStyle = g;
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(32, 34, 19, 25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(169,130,47,0.35)';
    for (const [x, y] of [
      [26, 42],
      [38, 30],
      [35, 46],
    ]) {
      ctx.beginPath();
      ctx.arc(x, y, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    shine(ctx, 25, 24, 18);
  },
  paper_ball(ctx) {
    ball(ctx, '#F8FAFC', 22);
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 2;
    const lines = [
      [14, 30, 28, 22, 40, 30],
      [20, 44, 30, 36, 46, 42],
      [26, 16, 32, 28, 48, 24],
      [16, 38, 24, 48, 34, 52],
    ];
    for (const [a, b, c, d, e, f] of lines) {
      ctx.beginPath();
      ctx.moveTo(a, b);
      ctx.lineTo(c, d);
      ctx.lineTo(e, f);
      ctx.stroke();
    }
    ctx.fillStyle = '#3B82F6';
    ctx.font = 'bold 9px sans-serif';
    ctx.fillText('TODO', 22, 38);
  },
  carnival_ball(ctx) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(32, 34, 24, 0, Math.PI * 2);
    ctx.clip();
    const cols = ['#EC4899', '#FBBF24', '#22D3EE', '#FFF8E7'];
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = cols[i % cols.length];
      ctx.beginPath();
      ctx.moveTo(32, 34);
      ctx.arc(32, 34, 26, (i * Math.PI) / 4, ((i + 1) * Math.PI) / 4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(32, 34, 24, 0, Math.PI * 2);
    ctx.stroke();
    shine(ctx, 23, 25, 22);
  },
  colour_bomb(ctx) {
    // powder pouch tied at the top
    const g = ctx.createLinearGradient(10, 20, 54, 58);
    g.addColorStop(0, '#F472B6');
    g.addColorStop(0.35, '#8B5CF6');
    g.addColorStop(0.7, '#06B6D4');
    g.addColorStop(1, '#FACC15');
    ctx.fillStyle = g;
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(24, 16);
    ctx.quadraticCurveTo(6, 40, 18, 54);
    ctx.quadraticCurveTo(32, 62, 46, 54);
    ctx.quadraticCurveTo(58, 40, 40, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.ellipse(32, 16, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(26, 8);
    ctx.lineTo(32, 14);
    ctx.lineTo(38, 8);
    ctx.stroke();
    shine(ctx, 22, 34, 18);
  },
  cow_dung(ctx) {
    // Cartoon swirl pile, three tiers, with stink lines
    const tiers: [number, number, number][] = [
      [32, 48, 22],
      [32, 34, 16],
      [33, 22, 10],
    ];
    tiers.forEach(([x, y, r], i) => {
      const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, 2, x, y, r);
      g.addColorStop(0, i === 2 ? '#B7793F' : '#A0642B');
      g.addColorStop(1, '#5B3412');
      ctx.fillStyle = g;
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.moveTo(33, 15);
    ctx.quadraticCurveTo(40, 8, 36, 4);
    ctx.stroke();
    ctx.strokeStyle = '#65A30D';
    ctx.lineWidth = 2.5;
    for (const dx of [-14, 14]) {
      ctx.beginPath();
      ctx.moveTo(32 + dx, 18);
      ctx.bezierCurveTo(32 + dx - 4, 13, 32 + dx + 4, 9, 32 + dx, 4);
      ctx.stroke();
    }
    shine(ctx, 26, 30, 14);
  },
  mud(ctx) {
    // Lumpy wet mud ball with drips
    const g = ctx.createRadialGradient(24, 26, 3, 32, 34, 27);
    g.addColorStop(0, '#9A6B3E');
    g.addColorStop(0.55, '#6B4423');
    g.addColorStop(1, '#3F2A14');
    ctx.fillStyle = g;
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    const lumps = 9;
    for (let i = 0; i <= lumps; i++) {
      const a = (i / lumps) * Math.PI * 2;
      const r = 22 + (i % 3 === 0 ? 3 : i % 2 === 0 ? -1.5 : 1.5);
      const x = 32 + Math.cos(a) * r;
      const y = 33 + Math.sin(a) * r * 0.95;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.quadraticCurveTo(32 + Math.cos(a - 0.35) * (r + 4), 33 + Math.sin(a - 0.35) * (r + 4), x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // drips
    ctx.fillStyle = '#5A3A1C';
    for (const [x, h] of [[22, 10], [36, 13], [44, 8]] as [number, number][]) {
      // (plain rect + round tip, works on older browsers without roundRect)
      ctx.fillRect(x - 3, 50, 6, h - 3);
      ctx.strokeRect(x - 3, 50, 6, h - 3);
      ctx.beginPath();
      ctx.arc(x, 50 + h - 3, 3, 0, Math.PI);
      ctx.fill();
      ctx.stroke();
    }
    // pebbles and wet shine
    ctx.fillStyle = '#C8A27A';
    for (const [x, y] of [[40, 28], [27, 40], [36, 42]] as [number, number][]) {
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    shine(ctx, 24, 25, 18);
  },
  sticky_notes(ctx) {
    const cols = ['#FB7185', '#60A5FA', '#FDE047'];
    cols.forEach((c, i) => {
      ctx.save();
      ctx.translate(32, 34);
      ctx.rotate((i - 1) * 0.22);
      ctx.fillStyle = c;
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 3;
      ctx.fillRect(-19 + i * 2, -19 + i * 2, 36, 36);
      ctx.strokeRect(-19 + i * 2, -19 + i * 2, 36, 36);
      ctx.restore();
    });
    ctx.fillStyle = OUT;
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ASAP', 34, 40);
  },
};

export function createWeaponTextures(scene: Phaser.Scene) {
  (Object.keys(painters) as WeaponId[]).forEach((id) => {
    const key = weaponTextureKey(id);
    if (scene.textures.exists(key)) return;
    const tex = scene.textures.createCanvas(key, WEAPON_TEX_SIZE, WEAPON_TEX_SIZE);
    if (!tex) return;
    painters[id](tex.getContext());
    tex.refresh();
  });
}

/** Small generic particle textures used by impact effects. */
export function createParticleTextures(scene: Phaser.Scene) {
  const make = (key: string, w: number, h: number, draw: (g: Phaser.GameObjects.Graphics) => void) => {
    if (scene.textures.exists(key)) return;
    const g = scene.make.graphics({}, false);
    draw(g);
    g.generateTexture(key, w, h);
    g.destroy();
  };
  make('p_dot', 16, 16, (g) => {
    g.fillStyle(0xffffff, 1);
    g.fillCircle(8, 8, 8);
  });
  make('p_confetti', 10, 16, (g) => {
    g.fillStyle(0xffffff, 1);
    g.fillRect(0, 0, 10, 16);
  });
  make('p_star', 24, 24, (g) => {
    g.fillStyle(0xffffff, 1);
    const pts: Phaser.Math.Vector2[] = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 12 : 5;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      pts.push(new Phaser.Math.Vector2(12 + Math.cos(a) * r, 12 + Math.sin(a) * r));
    }
    g.fillPoints(pts, true);
  });
  make('p_shell', 14, 12, (g) => {
    g.fillStyle(0xfff7e6, 1);
    g.lineStyle(2, 0x181b20, 1);
    g.fillTriangle(1, 11, 7, 1, 13, 11);
    g.strokeTriangle(1, 11, 7, 1, 13, 11);
  });
}
