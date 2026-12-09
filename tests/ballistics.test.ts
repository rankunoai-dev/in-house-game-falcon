import { describe, expect, it } from 'vitest';
import { WEAPONS } from '../src/config/gameConfig';
import { computeLayout } from '../src/game/environment/layout';
import {
  ThrowGeometry,
  hitTest,
  launchFromDrag,
  launchToPoint,
  maxPullFor,
  previewPoints,
  resolveFlight,
  sampleFlight,
} from '../src/game/physics/ballistics';

function geoFor(w: number, h: number): ThrowGeometry {
  const L = computeLayout(w, h);
  return { launchX: L.launchX, launchY: L.launchY, floorY: L.floorY, planeScale: L.planeScale, s: L.s, width: L.W };
}

const desktop = geoFor(1280, 720);
const phone = geoFor(780, 1400);

describe('ballistics', () => {
  it('click-to-aim launches arrive exactly at the aimed point', () => {
    for (const geo of [desktop, phone]) {
      for (const w of Object.values(WEAPONS)) {
        const aimX = geo.launchX + 120 * geo.s;
        const aimY = geo.floorY - 150 * geo.s;
        const lp = launchToPoint(aimX, aimY, geo, w);
        const end = resolveFlight(geo, lp);
        expect(end.kind).toBe('plane');
        expect(end.sample.x).toBeCloseTo(aimX, 5);
        expect(end.sample.y).toBeCloseTo(aimY, 5);
      }
    }
  });

  it('starts at the launch point and follows gravity', () => {
    const lp = launchToPoint(desktop.launchX, desktop.floorY - 100, desktop, WEAPONS.tomato);
    const s0 = sampleFlight(desktop, lp, 0);
    expect(s0.x).toBe(desktop.launchX);
    expect(s0.y).toBe(desktop.launchY);
    // vertical velocity decreases over time (gravity)
    const h1 = sampleFlight(desktop, lp, 0.1).h - sampleFlight(desktop, lp, 0).h;
    const h2 = sampleFlight(desktop, lp, 0.3).h - sampleFlight(desktop, lp, 0.2).h;
    expect(h2).toBeLessThan(h1);
  });

  it('drag power controls height: weak drags fall short, mid drags reach the target, huge drags fly over', () => {
    const pull = maxPullFor(desktop);
    const weak = launchFromDrag(0, pull * 0.08, desktop, WEAPONS.tomato)!;
    expect(resolveFlight(desktop, weak).kind).toBe('short');
    const mid = launchFromDrag(0, pull * 0.45, desktop, WEAPONS.tomato)!;
    const midEnd = resolveFlight(desktop, mid);
    expect(midEnd.kind).toBe('plane');
    expect(midEnd.sample.y).toBeLessThan(desktop.floorY);
    expect(midEnd.sample.y).toBeGreaterThan(desktop.floorY - 220 * desktop.s);
    const full = launchFromDrag(0, pull, desktop, WEAPONS.tomato)!;
    expect(resolveFlight(desktop, full).sample.y).toBeLessThan(desktop.floorY - 220 * desktop.s);
  });

  it('drag angle controls direction and tiny drags do not throw', () => {
    const pull = maxPullFor(desktop);
    expect(launchFromDrag(1, 1, desktop, WEAPONS.tomato)).toBeNull();
    const left = launchFromDrag(pull * 0.3, pull * 0.4, desktop, WEAPONS.tomato)!; // drag right-down → throw left
    expect(resolveFlight(desktop, left).sample.x).toBeLessThan(desktop.launchX);
  });

  it('weapons fly differently (paper floats, egg drops)', () => {
    const pull = maxPullFor(desktop);
    const paper = resolveFlight(desktop, launchFromDrag(0, pull * 0.4, desktop, WEAPONS.paper_ball)!).sample.y;
    const egg = resolveFlight(desktop, launchFromDrag(0, pull * 0.4, desktop, WEAPONS.egg)!).sample.y;
    expect(paper).not.toBeCloseTo(egg, 0);
  });

  it('trajectory preview length follows the difficulty aim assist', () => {
    const lp = launchToPoint(desktop.launchX, desktop.floorY - 120, desktop, WEAPONS.tomato);
    expect(previewPoints(desktop, lp, 6).length).toBe(6);
    expect(previewPoints(desktop, lp, 16).at(-1)!.z).toBeCloseTo(1);
  });
});

describe('hit detection', () => {
  const pose = { x: 500, y: 400, scaleX: 1, scaleY: 1, rotation: 0, s: 1 };

  it('detects head, chest centre, body and misses', () => {
    expect(hitTest(500, 250, pose, 0).zone).toBe('head');
    expect(hitTest(500, 250, pose, 0).precise).toBe(true);
    expect(hitTest(500, 320, pose, 0).zone).toBe('center');
    expect(hitTest(530, 300, pose, 0).zone).toBe('body');
    expect(hitTest(700, 300, pose, 0).zone).toBe('miss');
  });

  it('a ducking target (squashed) is missed by a head-height throw', () => {
    const ducked = { ...pose, scaleY: 0.52, scaleX: 1.18 };
    expect(hitTest(500, 250, ducked, 0).zone).toBe('miss');
  });

  it('projectile radius and hitbox scale make hits more forgiving', () => {
    expect(hitTest(500 + 52, 250, pose, 0).zone).toBe('miss');
    expect(hitTest(500 + 52, 250, pose, 14).zone).toBe('head');
    expect(hitTest(500 + 44, 250, pose, 0, 1.2).zone).toBe('head');
  });
});
