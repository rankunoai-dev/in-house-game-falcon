import 'dotenv/config';
import path from 'node:path';

const bool = (v, d = false) => (v === undefined || v === '' ? d : ['1', 'true', 'yes', 'on'].includes(String(v).toLowerCase()));

const isProd = process.env.NODE_ENV === 'production';

export const config = {
  isProd,
  port: Number(process.env.PORT || 3001),
  allowedOrigins: (process.env.ALLOWED_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),

  /** 'local' (mock, no SharePoint) or 'sharepoint' (Microsoft Graph). */
  assetMode: process.env.ASSET_PROVIDER_MODE === 'sharepoint' ? 'sharepoint' : 'local',

  /** 'easyauth' (Azure App Service / Entra ID) or 'none' (development only). */
  authMode: process.env.AUTH_MODE === 'easyauth' ? 'easyauth' : 'none',

  masksEnabled: bool(process.env.MASKS_ENABLED, true),
  leaderboardEnabled: bool(process.env.LEADERBOARD_ENABLED, true),
  leaderboardFile: process.env.LEADERBOARD_FILE || '',

  graph: {
    tenantId: process.env.AZURE_TENANT_ID || '',
    clientId: process.env.AZURE_CLIENT_ID || '',
    clientSecret: process.env.AZURE_CLIENT_SECRET || '',
    driveId: process.env.SHAREPOINT_DRIVE_ID || '',
    rootFolder: (process.env.SHAREPOINT_ROOT_FOLDER || 'Falconrise_Carnival').replace(/^\/+|\/+$/g, ''),
  },

  sessionSecret: process.env.SESSION_SECRET || '',
  /** Password for the organiser's admin panel. Empty = admin panel off. */
  adminPassword: process.env.ADMIN_PASSWORD || '',
  /** Optional JSON file to keep the play log across restarts (e.g. on a Railway volume). */
  playsFile: process.env.PLAYS_FILE || '',
  /** Shared Stress Busters file. Defaults to busters.json next to PLAYS_FILE. */
  bustersFile: process.env.BUSTERS_FILE || (process.env.PLAYS_FILE ? path.join(path.dirname(process.env.PLAYS_FILE), 'busters.json') : ''),
  serveStatic: bool(process.env.SERVE_STATIC, false),
  throwsPerRound: Number(process.env.THROWS_PER_ROUND || 10),
  minRoundMs: Number(process.env.MIN_ROUND_MS || 8000),
};

export function graphConfigured() {
  const g = config.graph;
  return Boolean(g.tenantId && g.clientId && g.clientSecret && g.driveId);
}

export function validateConfig() {
  const problems = [];
  if (!config.sessionSecret || config.sessionSecret.length < 32 || config.sessionSecret.startsWith('replace-with')) {
    if (config.isProd) problems.push('SESSION_SECRET must be a random string of at least 32 characters in production.');
  }
  if (config.isProd && config.authMode === 'none') {
    problems.push('AUTH_MODE=none in production: masks, memes and the leaderboard will be disabled until authentication is configured.');
  }
  if (config.assetMode === 'sharepoint' && !graphConfigured()) {
    problems.push('ASSET_PROVIDER_MODE=sharepoint but Graph credentials / drive ID are missing: falling back to local mock assets.');
  }
  return problems;
}
