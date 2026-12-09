/**
 * Deterministic 2.5D ballistics.
 *
 * A throw travels from the player (depth z = 0) into the booth (z = 1, the
 * target plane). Height h follows real projectile motion under gravity. The
 * projectile is only judged against the target when it reaches z = 1, so a ball
 * that merely passes *in front of* the target on screen cannot score.
 *
 *   z(t)      = t / flightTime
 *   h(t)      = vh·t − ½·g·t²
 *   x(t)      = launchX + vx·t
 *   screenY   = lerp(launchY, floorY, z) − h·k(z)
 *   k(z)      = lerp(1, planeScale, z)          (perspective shrink)
 */

export const BASE_GRAVITY = 900; // design px / s² at scale 1
export const BASE_FLIGHT_TIME = 0.64; // seconds to reach the target plane
export const BACK_WALL_Z = 1.25;

export interface ThrowGeometry {
  launchX: number;
  launchY: number;
  /** Screen Y of the target's feet (the target plane floor). */
  floorY: number;
  /** Perspective scale at the target plane. */
  planeScale: number;
  /** Layout scale (1 = design size). */
  s: number;
  /** Canvas width, used to scale lateral aim. */
  width: number;
}

export interface WeaponPhysics {
  gravityScale: number;
  speedMultiplier: number;
}

export interface LaunchParams {
  vx: number;
  vh: number;
  gravity: number;
  flightTime: number;
  /** 0..1 pull strength, for UI feedback. */
  power: number;
}

export interface FlightSample {
  t: number;
  z: number;
  x: number;
  y: number;
  h: number;
  scale: number;
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function depthScale(geo: ThrowGeometry, z: number): number {
  return lerp(1, geo.planeScale, z);
}

export function sampleFlight(geo: ThrowGeometry, lp: LaunchParams, t: number): FlightSample {
  const z = t / lp.flightTime;
  const h = lp.vh * t - 0.5 * lp.gravity * t * t;
  const k = depthScale(geo, z);
  const groundY = lerp(geo.launchY, geo.floorY, z);
  return { t, z, x: geo.launchX + lp.vx * t, y: groundY - h * k, h, scale: k };
}

export function physicsFor(geo: ThrowGeometry, weapon: WeaponPhysics) {
  return {
    gravity: BASE_GRAVITY * geo.s * weapon.gravityScale,
    flightTime: BASE_FLIGHT_TIME / weapon.speedMultiplier,
  };
}

/** Max drag distance (screen px) that maps to full power. */
export function maxPullFor(geo: ThrowGeometry): number {
  return 200 * geo.s;
}

export const MIN_PULL_RATIO = 0.06;

/**
 * Slingshot mapping: drag away from the target (usually downwards) to throw.
 * Drag length sets power (height), drag angle sets lateral direction.
 * Returns null when the drag is too short to count as a throw.
 */
export function launchFromDrag(
  dragDx: number,
  dragDy: number,
  geo: ThrowGeometry,
  weapon: WeaponPhysics
): LaunchParams | null {
  const maxPull = maxPullFor(geo);
  const len = Math.hypot(dragDx, dragDy);
  if (len < maxPull * MIN_PULL_RATIO) return null;

  const power = Math.min(len, maxPull) / maxPull;
  // Dragging down = throwing forward. Upward drags are clamped so they still throw.
  const forward = Math.max(0.3, dragDy / len);
  const lateral = -dragDx / len;

  const { gravity, flightTime } = physicsFor(geo, weapon);
  const vh = geo.s * (200 + 760 * power) * forward;
  const vx = lateral * geo.width * 1.15 * (0.5 + 0.5 * power);

  return { vx, vh, gravity, flightTime, power };
}

/** Click-to-aim: compute the launch that arrives exactly at a screen point on the target plane. */
export function launchToPoint(
  aimX: number,
  aimY: number,
  geo: ThrowGeometry,
  weapon: WeaponPhysics
): LaunchParams {
  const { gravity, flightTime } = physicsFor(geo, weapon);
  const hStar = Math.max(0, (geo.floorY - aimY) / geo.planeScale);
  const vh = (hStar + 0.5 * gravity * flightTime * flightTime) / flightTime;
  const vx = (aimX - geo.launchX) / flightTime;
  const power = Math.min(1, Math.max(0, (vh / geo.s - 200) / 760));
  return { vx, vh, gravity, flightTime, power };
}

/** Time at which the projectile drops back to h = 0 (lands on the floor), or Infinity. */
export function groundContactTime(lp: LaunchParams): number {
  if (lp.vh <= 0) return 0;
  return (2 * lp.vh) / lp.gravity;
}

export type FlightResolution =
  | { kind: 'plane'; t: number; sample: FlightSample }
  | { kind: 'short'; t: number; sample: FlightSample };

/** Where does this throw end up first: falling short on the floor, or reaching the target plane? */
export function resolveFlight(geo: ThrowGeometry, lp: LaunchParams): FlightResolution {
  const tGround = groundContactTime(lp);
  if (tGround < lp.flightTime) {
    return { kind: 'short', t: tGround, sample: sampleFlight(geo, lp, tGround) };
  }
  return { kind: 'plane', t: lp.flightTime, sample: sampleFlight(geo, lp, lp.flightTime) };
}

/** Trajectory preview dots. `dots` ≥ 13 reaches the target plane. */
export function previewPoints(geo: ThrowGeometry, lp: LaunchParams, dots: number): FlightSample[] {
  const pts: FlightSample[] = [];
  const step = lp.flightTime / 12;
  const tGround = groundContactTime(lp);
  for (let i = 1; i <= dots; i++) {
    const t = Math.min(i * step, lp.flightTime);
    if (t > tGround) break;
    pts.push(sampleFlight(geo, lp, t));
    if (t >= lp.flightTime) break;
  }
  return pts;
}

// ---------------------------------------------------------------------------
// Target hit testing (pure, used by the scene and tests)
// ---------------------------------------------------------------------------

/** Target hitboxes in target-local design units (feet at 0,0; up is negative). */
export const TARGET_HITBOX = {
  head: { x: 0, y: -150, r: 40 },
  chest: { x: 0, y: -80, r: 20 },
  body: { x: -40, y: -118, w: 80, h: 80 },
} as const;

export interface TargetPose {
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  /** radians */
  rotation: number;
  /** Layout scale s applied to the character. */
  s: number;
}

export interface HitResult {
  zone: 'head' | 'center' | 'body' | 'miss';
  precise: boolean;
  localX: number;
  localY: number;
}

export function hitTest(
  px: number,
  py: number,
  pose: TargetPose,
  projectileRadiusLocal: number,
  hitboxScale = 1
): HitResult {
  // Screen → target-local
  const dx = px - pose.x;
  const dy = py - pose.y;
  const cos = Math.cos(-pose.rotation);
  const sin = Math.sin(-pose.rotation);
  const rx = dx * cos - dy * sin;
  const ry = dx * sin + dy * cos;
  const lx = rx / (pose.s * pose.scaleX);
  const ly = ry / (pose.s * pose.scaleY);
  const pad = projectileRadiusLocal;

  const { head, chest, body } = TARGET_HITBOX;
  const hr = head.r * hitboxScale;
  const dHead = Math.hypot(lx - head.x, ly - head.y);
  if (dHead <= hr + pad) {
    return { zone: 'head', precise: dHead <= hr * 0.4, localX: lx, localY: ly };
  }

  const cr = chest.r * hitboxScale;
  const dChest = Math.hypot(lx - chest.x, ly - chest.y);
  if (dChest <= cr + pad) {
    return { zone: 'center', precise: dChest <= cr * 0.55, localX: lx, localY: ly };
  }

  const bw = body.w * hitboxScale;
  const bh = body.h * hitboxScale;
  const bx = body.x * hitboxScale;
  const by = body.y + (body.h - bh) / 2;
  if (lx >= bx - pad && lx <= bx + bw + pad && ly >= by - pad && ly <= by + bh + pad) {
    return { zone: 'body', precise: false, localX: lx, localY: ly };
  }

  return { zone: 'miss', precise: false, localX: lx, localY: ly };
}
