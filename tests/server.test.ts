import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

let server: Server;
let base = '';

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.ASSET_PROVIDER_MODE = 'local';
  process.env.AUTH_MODE = 'none';
  process.env.MIN_ROUND_MS = '0';
  process.env.SESSION_SECRET = 'test-secret-test-secret-test-secret-1234';
  process.env.ADMIN_PASSWORD = 'correct-horse-battery';
  // @ts-expect-error plain JS module
  const { createServer } = await import('../server/index.js');
  server = createServer().listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => server?.close());

const get = (p: string) => fetch(base + p);
const post = (p: string, body: unknown) => fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

describe('backend: assets', () => {
  it('reports health and mask status', async () => {
    expect((await (await get('/api/health')).json()).ok).toBe(true);
    expect((await (await get('/api/assets/masks/status')).json()).enabled).toBe(true);
  });

  it('mask search needs 2+ letters and only returns approved, enabled people without photo paths', async () => {
    expect((await (await get('/api/assets/masks?q=m')).json()).masks).toEqual([]);
    const { masks } = await (await get('/api/assets/masks?q=mock')).json();
    expect(masks.map((m: { assetId: string }) => m.assetId)).toEqual(['mock-mask-01']);
    expect(JSON.stringify(masks)).not.toContain('photoPath');
    expect(JSON.stringify(masks)).not.toContain('Approved_Masks');
  });

  it('serves an approved mask via a short-lived signed URL, and rejects tampering and revoked masks', async () => {
    const { signedUrl } = await (await get('/api/assets/masks/mock-mask-01')).json();
    expect(signedUrl).toMatch(/^\/api\/assets\/file\//);
    const img = await get(signedUrl);
    expect(img.status).toBe(200);
    expect(img.headers.get('content-type')).toContain('image/png');
    expect(img.headers.get('cache-control')).toBe('no-store');
    expect((await get(signedUrl.slice(0, -3) + 'abc')).status).toBe(403);
    expect((await get('/api/assets/masks/mock-mask-02')).status).toBe(404); // revoked
    expect((await get('/api/assets/masks/mock-mask-03')).status).toBe(404); // disabled
  });

  it('meme manifest hides internal paths and unapproved memes; missing files 404 without crashing', async () => {
    const { memes } = await (await get('/api/assets/memes')).json();
    expect(memes.map((m: { id: string }) => m.id).sort()).toEqual(['mock-hit-stripes', 'mock-missing-file']);
    expect(JSON.stringify(memes)).not.toContain('Meme_Assets');
    const missing = memes.find((m: { id: string }) => m.id === 'mock-missing-file');
    expect((await get(missing.url)).status).toBe(404);
    expect((await get('/api/health')).status).toBe(200);
  });
});

describe('backend: leaderboard', () => {
  const throws = (zone = 'body') => Array.from({ length: 10 }, () => ({ zone, precise: false, weaponId: 'tomato' }));

  it('accepts a valid, server-replayed round once', async () => {
    const { token } = await (await post('/api/session/start', { difficulty: 'corporate' })).json();
    // 10 body hits: 1000 + combo3 100 + combo5 250 + combo10 250 = 1600
    const ok = await post('/api/leaderboard', { token, nickname: 'Tomato Ninja', score: 1600, accuracy: 100, throws: throws() });
    expect(ok.status).toBe(201);
    const again = await post('/api/leaderboard', { token, nickname: 'Tomato Ninja', score: 1600, accuracy: 100, throws: throws() });
    expect(again.status).toBe(400);
    const board = await (await get('/api/leaderboard')).json();
    expect(board.entries[0]).toMatchObject({ nickname: 'Tomato Ninja', score: 1600 });
    expect(Object.keys(board.entries[0]).sort()).toEqual(['accuracy', 'achievementTitle', 'date', 'id', 'nickname', 'score']);
  });

  it('rejects inflated scores and forged sessions', async () => {
    const { token } = await (await post('/api/session/start', {})).json();
    expect((await post('/api/leaderboard', { token, nickname: 'Cheater', score: 9999, accuracy: 100, throws: throws() })).status).toBe(400);
    expect((await post('/api/leaderboard', { token: 'forged.token', nickname: 'X', score: 0, accuracy: 0, throws: throws('miss') })).status).toBe(400);
  });
});

describe('backend: admin play log', () => {
  const admin = (pw?: string) => fetch(base + '/api/admin/plays', { headers: pw ? { 'x-admin-password': pw } : {} });

  it('refuses the admin list without the right password', async () => {
    expect((await admin()).status).toBe(401);
    expect((await admin('wrong')).status).toBe(401);
  });

  it('records a play from start to finish and shows it to the admin', async () => {
    const start = await post('/api/plays/start', { playerName: 'Priya <script>', target: 'Saurav', difficulty: 'corporate' });
    expect(start.status).toBe(201);
    const { id } = await start.json();
    let r = await (await admin('correct-horse-battery')).json();
    const live = r.plays.find((p: { id: string }) => p.id === id);
    expect(live.status).toBe('playing');
    expect(live.playerName).toBe('Priya script'); // markup stripped
    expect(r.stats.playingNow).toBeGreaterThanOrEqual(1);

    expect((await post(`/api/plays/${id}/finish`, { score: 450, hits: 3, totalThrows: 10, accuracy: 30, durationMs: 40000 })).status).toBe(200);
    expect((await post(`/api/plays/${id}/finish`, { score: 9999 })).status).toBe(409); // can't overwrite
    r = await (await admin('correct-horse-battery')).json();
    const done = r.plays.find((p: { id: string }) => p.id === id);
    expect(done).toMatchObject({ status: 'finished', score: 450, hits: 3, target: 'Saurav' });
  });

  it('records Stress Buster targets and ranks the most targeted people', async () => {
    const a = await (await post('/api/plays/start', { playerName: 'Meera', target: 'Monday Blues', difficulty: 'corporate', custom: { name: 'Monday Blues', words: ['Phir se <b>Monday</b>?', ''] } })).json();
    await post(`/api/plays/${a.id}/finish`, { score: 300, hits: 3, totalThrows: 10, accuracy: 30, durationMs: 1000, targetHits: { 'Monday Blues': 2, Rajat: 1 }, targetsFaced: ['Monday Blues', 'Rajat'] });
    const b = await (await post('/api/plays/start', { playerName: 'Kiran', target: 'Rajat', difficulty: 'corporate' })).json();
    await post(`/api/plays/${b.id}/finish`, { score: 400, hits: 4, totalThrows: 10, accuracy: 40, durationMs: 1000, targetHits: { Rajat: 4, '<x>': 'lots' }, targetsFaced: ['Rajat'] });

    const r = await (await admin('correct-horse-battery')).json();
    const play = r.plays.find((p: { id: string }) => p.id === a.id);
    expect(play.custom).toEqual({ name: 'Monday Blues', words: ['Phir se bMonday/b?'] });
    const rajat = r.stats.mostTargeted.find((t: { name: string }) => t.name === 'Rajat');
    expect(rajat).toMatchObject({ hits: 5, picks: 2, attackers: 2, custom: false });
    expect(r.stats.mostTargeted[0].name).toBe('Rajat');
    expect(r.stats.mostTargeted.find((t: { name: string }) => t.name === 'Monday Blues')).toMatchObject({ hits: 2, custom: true });
    expect(r.stats.rivalries[0]).toMatchObject({ player: 'Kiran', target: 'Rajat', hits: 4 });
    expect(r.stats.customTargets).toBeGreaterThanOrEqual(1);
  });

  it('rejects a play without a name', async () => {
    expect((await post('/api/plays/start', { playerName: '' })).status).toBe(400);
  });
});

describe('backend: community Stress Busters', () => {
  const pw = { 'x-admin-password': 'correct-horse-battery' };

  it('shares a buster with everyone, merges the same name and refuses abuse', async () => {
    const r1 = await post('/api/busters', { name: 'Monday  Morning', lines: ['Phir se?', '<b>x</b>'], createdBy: 'Meera' });
    expect(r1.status).toBe(201);
    const { buster } = await r1.json();
    expect(buster).toEqual({ id: buster.id, name: 'Monday Morning', lines: ['Phir se?', 'bx/b'], createdAt: expect.any(String) });
    expect(buster.createdBy).toBeUndefined(); // the player's name stays private

    const r2 = await post('/api/busters', { name: 'monday morning', lines: ['Phir se?', 'Alarm band karo'], createdBy: 'Kiran' });
    expect(r2.status).toBe(200);
    expect((await r2.json()).buster.lines).toEqual(['Phir se?', 'bx/b', 'Alarm band karo']);

    expect((await post('/api/busters', { name: 'Boss', lines: ['tu chutiya hai'] })).status).toBe(422);
    expect((await post('/api/busters', { name: 'B', lines: ['hi'] })).status).toBe(400);

    const list = await (await fetch(base + '/api/busters')).json();
    expect(list.busters.map((b: { name: string }) => b.name)).toEqual(['Monday Morning']);
  });

  it('lets only the admin see creators and remove a buster', async () => {
    expect((await fetch(base + '/api/admin/busters')).status).toBe(401);
    const admin = await (await fetch(base + '/api/admin/busters', { headers: pw })).json();
    const b = admin.busters.find((x: { name: string }) => x.name === 'Monday Morning');
    expect(b.createdBy).toBe('Meera, Kiran');

    expect((await fetch(base + `/api/admin/busters/${b.id}`, { method: 'DELETE' })).status).toBe(401);
    expect((await fetch(base + `/api/admin/busters/${b.id}`, { method: 'DELETE', headers: pw })).status).toBe(200);
    const list = await (await fetch(base + '/api/busters')).json();
    expect(list.busters).toHaveLength(0);
  });
});
