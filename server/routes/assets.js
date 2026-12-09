import { Readable } from 'node:stream';
import { Router } from 'express';
import { config } from '../config.js';
import { getApprovedMasks, getApprovedMemes, openFile, sourceMode } from '../integrations/assetSource.js';
import { sign, verify } from '../lib/signing.js';
import { requireAuth } from '../middleware/auth.js';
import { rateLimit } from '../middleware/security.js';

const MASK_URL_TTL = 5 * 60; // seconds: mask photos get short-lived URLs
const MEME_URL_TTL = 2 * 60 * 60;
const MIN_QUERY = 2;
const MAX_RESULTS = 8;

export const assetsRouter = Router();

assetsRouter.get('/masks/status', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ enabled: Boolean(config.masksEnabled && req.authenticated), source: sourceMode() });
});

assetsRouter.use(requireAuth);

/** Meme manifest with internal paths replaced by signed URLs. */
assetsRouter.get('/memes', async (_req, res) => {
  try {
    const memes = await getApprovedMemes();
    res.set('Cache-Control', 'private, max-age=300');
    res.json({
      memes: memes.map((m) => ({
        id: m.id,
        type: m.type,
        title: m.title,
        caption: m.caption,
        emoji: m.emoji,
        category: m.category,
        presentation: m.presentation,
        durationMs: m.durationMs,
        audioEnabled: Boolean(m.audioEnabled),
        probability: m.probability,
        cooldownMs: m.cooldownMs,
        priority: m.priority,
        enabled: true,
        approved: true,
        url: `/api/assets/file/${sign({ k: 'meme', id: m.id }, MEME_URL_TTL)}`,
      })),
    });
  } catch (err) {
    console.warn('Meme manifest unavailable:', err.message);
    res.json({ memes: [] }); // client falls back to built-in comic cards
  }
});

/** Approved-only name search. Never returns the whole list, never photo paths. */
assetsRouter.get('/masks', rateLimit({ windowMs: 60_000, max: 40 }), async (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (!config.masksEnabled) return res.json({ masks: [] });
  const q = String(req.query.q || '').trim().toLowerCase().slice(0, 60);
  if (q.length < MIN_QUERY) return res.json({ masks: [] });
  try {
    const masks = await getApprovedMasks();
    const matches = masks
      .filter((m) => m.displayName.toLowerCase().includes(q))
      .slice(0, MAX_RESULTS)
      .map((m) => ({ assetId: m.assetId, displayName: m.displayName, department: m.department, consentStatus: 'approved', enabled: true }));
    res.json({ masks: matches });
  } catch (err) {
    console.warn('Mask manifest unavailable:', err.message);
    res.json({ masks: [] });
  }
});

/** Issues a short-lived URL for one approved mask photo. */
assetsRouter.get('/masks/:assetId', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (!config.masksEnabled) return res.status(404).json({ error: 'Masks disabled' });
  try {
    const masks = await getApprovedMasks();
    const m = masks.find((x) => x.assetId === req.params.assetId);
    if (!m) return res.status(404).json({ error: 'Not available' });
    res.json({ signedUrl: `/api/assets/file/${sign({ k: 'mask', id: m.assetId }, MASK_URL_TTL)}` });
  } catch {
    res.status(503).json({ error: 'Unavailable' });
  }
});

/** Streams an approved file referenced by a signed token. */
assetsRouter.get('/file/:token', async (req, res) => {
  const tok = verify(req.params.token);
  if (!tok || (tok.k !== 'mask' && tok.k !== 'meme')) return res.status(403).end();
  try {
    let relative;
    if (tok.k === 'mask') {
      if (!config.masksEnabled) return res.status(404).end();
      const m = (await getApprovedMasks()).find((x) => x.assetId === tok.id);
      if (!m) return res.status(404).end(); // consent revoked since the URL was issued
      relative = m.photoPath;
      res.set('Cache-Control', 'no-store');
    } else {
      const m = (await getApprovedMemes()).find((x) => x.id === tok.id);
      if (!m) return res.status(404).end();
      relative = `Meme_Assets/${m.file}`;
      res.set('Cache-Control', 'private, max-age=3600');
    }
    const { body, type } = await openFile(relative);
    res.type(type);
    if (Buffer.isBuffer(body)) return res.send(body);
    Readable.fromWeb(body).pipe(res);
  } catch {
    res.status(404).end();
  }
});
