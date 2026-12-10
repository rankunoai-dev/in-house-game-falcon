import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { config, validateConfig } from './config.js';
import { sourceMode } from './integrations/assetSource.js';
import { resolveAuth } from './middleware/auth.js';
import { quietLogger, securityHeaders } from './middleware/security.js';
import { assetsRouter } from './routes/assets.js';
import { bustersRouter } from './routes/busters.js';
import { leaderboardRouter } from './routes/leaderboard.js';
import { playsRouter } from './routes/plays.js';

/**
 * Optional backend for BHAD-ASS!. The core game never needs it.
 * Provides: approved SharePoint masks + memes (via Graph), shared leaderboard.
 */
export function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(quietLogger);
  app.use(securityHeaders);
  app.use(
    cors({
      origin: (origin, cb) => cb(null, !origin || config.allowedOrigins.includes(origin)),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '32kb' }));
  app.use(resolveAuth);

  app.get('/api/health', (_req, res) => res.json({ ok: true, assets: sourceMode(), auth: config.authMode }));
  app.use('/api/assets', assetsRouter);
  app.use('/api', playsRouter);
  app.use('/api', bustersRouter);
  app.use('/api', leaderboardRouter);

  if (config.serveStatic) {
    const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
    app.use(express.static(dist, { maxAge: '1h', index: 'index.html' }));
  }

  app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
  return app;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  for (const p of validateConfig()) console.warn(`[config] ${p}`);
  createServer().listen(config.port, () => {
    console.log(`BHAD-ASS! backend on http://localhost:${config.port} (assets: ${sourceMode()}, auth: ${config.authMode})`);
  });
}
