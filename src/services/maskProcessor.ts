/**
 * Turns an approved photo into a playful paper face-mask using ordinary 2D
 * canvas operations: centre-crop, circular clip, cream paper rim, charcoal
 * outline and two string holes. No AI, no face swapping, and no changes to
 * expressions: the photo itself is only cropped and scaled.
 *
 * The result lives in memory only (a data URL handed to the game) and is
 * dropped when the round ends.
 */

export interface FaceBox {
  /** Normalised 0..1 centre and size of the face within the photo. */
  cx: number;
  cy: number;
  size: number;
}

const OUTPUT = 256;

export function loadImage(url: string, timeoutMs = 8000): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!url.startsWith('data:')) img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => reject(new Error('Mask image timed out')), timeoutMs);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error('Mask image failed to load'));
    };
    img.src = url;
  });
}

/** Square crop region in source pixels. Default: centred on the upper-middle (where faces usually are). */
export function computeCrop(width: number, height: number, face?: FaceBox) {
  if (face) {
    const size = Math.min(width, height, face.size * Math.max(width, height));
    const sx = Math.min(Math.max(0, face.cx * width - size / 2), width - size);
    const sy = Math.min(Math.max(0, face.cy * height - size / 2), height - size);
    return { sx, sy, size };
  }
  const size = Math.min(width, height);
  const sx = (width - size) / 2;
  // Portrait photos: bias upwards towards the face
  const sy = height > width ? Math.min(height - size, (height - size) * 0.25) : (height - size) / 2;
  return { sx, sy, size };
}

export async function buildPaperMask(url: string, face?: FaceBox): Promise<string> {
  const img = await loadImage(url);
  const canvas = document.createElement('canvas');
  canvas.width = OUTPUT;
  canvas.height = OUTPUT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const c = OUTPUT / 2;
  const rim = 14;
  const outline = 6;
  const { sx, sy, size } = computeCrop(img.naturalWidth || img.width, img.naturalHeight || img.height, face);

  // paper rim with a slightly wobbly, hand-cut edge
  ctx.beginPath();
  const steps = 48;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r = c - outline / 2 - (i % 2 === 0 ? 0 : 2);
    const x = c + Math.cos(a) * r;
    const y = c + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = '#FFF8E7';
  ctx.fill();
  ctx.lineWidth = outline;
  ctx.strokeStyle = '#181B20';
  ctx.stroke();

  // photo, clipped to a circle
  ctx.save();
  ctx.beginPath();
  ctx.arc(c, c, c - rim - outline / 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(img, sx, sy, size, size, rim, rim, OUTPUT - rim * 2, OUTPUT - rim * 2);
  ctx.restore();

  // inner outline + string holes so it reads as a physical paper mask
  ctx.beginPath();
  ctx.arc(c, c, c - rim - outline / 2, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#181B20';
  ctx.stroke();
  for (const x of [rim / 2 + 4, OUTPUT - rim / 2 - 4]) {
    ctx.beginPath();
    ctx.arc(x, c, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#181B20';
    ctx.fill();
  }

  return canvas.toDataURL('image/png');
}
