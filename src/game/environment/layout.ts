/**
 * Responsive stall layout. Everything is derived from canvas size so the same
 * scene works in landscape (desktop) and portrait (phone from an email link).
 */
export interface StallLayout {
  W: number;
  H: number;
  s: number;
  portrait: boolean;
  stallLeft: number;
  stallRight: number;
  stallW: number;
  roofY: number;
  canopyBottom: number;
  floorY: number;
  panelTopY: number;
  panelBottomY: number;
  counterTopY: number;
  launchX: number;
  launchY: number;
  planeScale: number;
  targetMinX: number;
  targetMaxX: number;
  falconLeftX: number;
  falconRightX: number;
  signY: number;
  spectatorSlots: { x: number; y: number }[];
}

export function computeLayout(W: number, H: number): StallLayout {
  const portrait = H > W * 1.05;
  const s = Math.min(W / 820, H / 760);
  const stallW = Math.min(W * 0.96, 1250 * s);
  const stallLeft = (W - stallW) / 2;
  const stallRight = stallLeft + stallW;

  const topPad = portrait ? H * 0.07 : 8 * s;
  const roofY = topPad + 82 * s;
  const canopyBottom = roofY + 96 * s;
  const floorY = canopyBottom + 250 * s;
  const panelTopY = floorY - 42 * s;
  const panelBottomY = floorY + 24 * s;
  const counterTopY = Math.max(floorY + 140 * s, portrait ? H * 0.82 : H - 150 * s);
  const launchY = counterTopY - 22 * s;

  const spectatorSlots = [0.075, 0.16, 0.84, 0.925].map((f) => ({ x: stallLeft + stallW * f, y: floorY }));

  return {
    W,
    H,
    s,
    portrait,
    stallLeft,
    stallRight,
    stallW,
    roofY,
    canopyBottom,
    floorY,
    panelTopY,
    panelBottomY,
    counterTopY,
    launchX: W / 2,
    launchY,
    planeScale: portrait ? 0.5 : 0.58,
    targetMinX: stallLeft + stallW * 0.25,
    targetMaxX: stallRight - stallW * 0.25,
    falconLeftX: stallLeft + 80 * s,
    falconRightX: stallRight - 80 * s,
    signY: roofY - 36 * s,
    spectatorSlots,
  };
}
