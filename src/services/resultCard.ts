import QRCode from 'qrcode';
import { CARNIVAL_CONFIG } from '../config/gameConfig';
import { GameResultSummary } from '../types/game';

/**
 * Renders the shareable result card (1080×1350, Instagram/Teams friendly).
 * Contains ONLY: branding, optional nickname, score, accuracy, achievement,
 * date and a QR/link. Never the selected colleague's name or photo.
 */
export const CARD_W = 1080;
export const CARD_H = 1350;

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawFalcon(ctx: CanvasRenderingContext2D, x: number, y: number, body: string, head: string, flip: boolean, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip ? -scale : scale, scale);
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#181B20';
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 0, 52, 62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFF8E7';
  ctx.beginPath();
  ctx.ellipse(0, 14, 30, 38, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = head;
  ctx.beginPath();
  ctx.arc(0, -70, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // sunglasses
  ctx.fillStyle = '#181B20';
  rr(ctx, -38, -84, 32, 20, 6);
  ctx.fill();
  rr(ctx, 6, -84, 32, 20, 6);
  ctx.fill();
  ctx.fillRect(-8, -78, 16, 5);
  // beak
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.moveTo(-12, -56);
  ctx.lineTo(16, -56);
  ctx.lineTo(4, -36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // wing pointing up
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(56, -30, 16, 44, -0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export async function renderResultCard(summary: GameResultSummary, nickname: string, link: string): Promise<HTMLCanvasElement> {
  if (document.fonts?.ready) await document.fonts.ready;
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d')!;

  // Background
  const bg = ctx.createLinearGradient(0, 0, 0, CARD_H);
  bg.addColorStop(0, '#0F5563');
  bg.addColorStop(1, '#0B2F38');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.strokeStyle = 'rgba(227,185,100,0.12)';
  ctx.lineWidth = 3;
  for (let x = -CARD_H; x < CARD_W; x += 70) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + CARD_H, CARD_H);
    ctx.stroke();
  }

  // Canopy stripes
  const scallops = 9;
  const sw = CARD_W / scallops;
  for (let i = 0; i < scallops; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#F05D5E' : '#FFF8E7';
    ctx.beginPath();
    ctx.moveTo(i * sw, 0);
    ctx.lineTo((i + 1) * sw, 0);
    ctx.lineTo((i + 1) * sw, 120);
    ctx.quadraticCurveTo(i * sw + sw / 2, 175, i * sw, 120);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#E3B964';
  ctx.fillRect(0, 0, CARD_W, 18);

  // Gold frame
  ctx.strokeStyle = '#E3B964';
  ctx.lineWidth = 10;
  rr(ctx, 30, 30, CARD_W - 60, CARD_H - 60, 36);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Title
  ctx.font = '150px Bangers, Impact, sans-serif';
  ctx.lineWidth = 16;
  ctx.strokeStyle = '#181B20';
  ctx.strokeText('BHAD-ASS!', CARD_W / 2, 280);
  ctx.fillStyle = '#C7414A';
  ctx.fillText('BHAD-ASS!', CARD_W / 2, 290);
  ctx.fillStyle = '#FFD166';
  ctx.fillText('BHAD-ASS!', CARD_W / 2, 280);
  ctx.font = '600 34px Fredoka, sans-serif';
  ctx.fillStyle = '#FFF8E7';
  ctx.fillText(CARNIVAL_CONFIG.subtitle, CARD_W / 2, 375);

  // Falcons
  drawFalcon(ctx, 150, 560, '#0F766E', '#14B8A6', false, 1);
  drawFalcon(ctx, CARD_W - 150, 560, '#F05D5E', '#F4A261', true, 1);

  // Main claim
  const name = nickname.trim();
  ctx.fillStyle = '#FFF8E7';
  ctx.font = '48px Bangers, Impact, sans-serif';
  ctx.fillText(name ? `${name.toUpperCase()} JUST SCORED` : 'I JUST SCORED', CARD_W / 2, 470);
  ctx.font = '210px Bangers, Impact, sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#181B20';
  const scoreText = summary.score.toLocaleString('en-IN');
  ctx.strokeText(scoreText, CARD_W / 2, 610);
  ctx.fillStyle = '#FFD166';
  ctx.fillText(scoreText, CARD_W / 2, 610);
  ctx.font = '46px Bangers, Impact, sans-serif';
  ctx.fillStyle = '#FFF8E7';
  ctx.fillText('IN BHAD-ASS!', CARD_W / 2, 730);

  // Achievement ribbon
  ctx.fillStyle = '#181B20';
  rr(ctx, 120, 790, CARD_W - 240, 110, 55);
  ctx.fill();
  ctx.font = '30px Fredoka, sans-serif';
  ctx.fillStyle = '#E3B964';
  ctx.fillText('ACHIEVEMENT', CARD_W / 2, 822);
  ctx.font = '52px Bangers, Impact, sans-serif';
  ctx.fillStyle = '#FFD166';
  ctx.fillText(`${summary.achievement.badgeEmoji} ${summary.achievement.title}`, CARD_W / 2, 866);

  // Stats
  const stats = [
    ['ACCURACY', `${summary.accuracy}%`],
    ['HITS', `${summary.hits}/${summary.totalThrows}`],
    ['BEST COMBO', `${summary.bestCombo}×`],
  ];
  stats.forEach(([label, value], i) => {
    const x = 220 + i * 320;
    ctx.fillStyle = 'rgba(255,248,231,0.1)';
    rr(ctx, x - 135, 918, 270, 122, 24);
    ctx.fill();
    ctx.fillStyle = '#FFF8E7';
    ctx.font = '600 26px Fredoka, sans-serif';
    ctx.fillText(label, x, 950);
    ctx.font = '64px Bangers, Impact, sans-serif';
    ctx.fillStyle = '#F4A261';
    ctx.fillText(value, x, 1004);
  });

  // Challenge + event + QR
  ctx.textAlign = 'left';
  ctx.font = '50px Bangers, Impact, sans-serif';
  ctx.fillStyle = '#FFD166';
  ctx.fillText('CAN YOU BEAT MY SCORE?', 90, 1130);
  ctx.font = '600 30px Fredoka, sans-serif';
  ctx.fillStyle = '#FFF8E7';
  ctx.fillText(`${CARNIVAL_CONFIG.presentedBy} · ${CARNIVAL_CONFIG.eventName.replace(' 2026', '')}`, 90, 1190);
  ctx.fillText(CARNIVAL_CONFIG.eventDate, 90, 1235);

  if (link) {
    try {
      const qr = document.createElement('canvas');
      await QRCode.toCanvas(qr, link, { width: 210, margin: 1, color: { dark: '#181B20', light: '#FFF8E7' } });
      ctx.fillStyle = '#FFF8E7';
      rr(ctx, CARD_W - 290, 1062, 230, 230, 18);
      ctx.fill();
      ctx.drawImage(qr, CARD_W - 280, 1072, 210, 210);
    } catch {
      /* QR is optional */
    }
  }
  return canvas;
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
}

export async function downloadCanvas(canvas: HTMLCanvasElement, filename: string) {
  const blob = await canvasToBlob(canvas);
  const url = blob ? URL.createObjectURL(blob) : canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (blob) setTimeout(() => URL.revokeObjectURL(url), 2000);
}
