import { GameSettings } from '../types/game';

const KEY = 'falconrise_bhadass_settings';

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function guessLowEnd(): boolean {
  if (typeof navigator === 'undefined') return false;
  const cores = navigator.hardwareConcurrency ?? 8;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  return cores <= 2 || mem <= 2;
}

export function defaultSettings(): GameSettings {
  return {
    reducedMotion: prefersReducedMotion(),
    quality: guessLowEnd() ? 'lite' : 'high',
    language: 'hinglish',
    aimMode: 'drag',
  };
}

export function loadSettings(): GameSettings {
  const base = defaultSettings();
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...base, ...JSON.parse(raw) } : base;
  } catch {
    return base;
  }
}

export function saveSettings(s: GameSettings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}
