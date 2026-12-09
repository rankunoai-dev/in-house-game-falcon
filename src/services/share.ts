import { CARNIVAL_CONFIG } from '../config/gameConfig';

/** Challenge links carry only the score: never the target or mask. */
export function buildChallengeUrl(score: number, base = CARNIVAL_CONFIG.shareUrl): string {
  try {
    const url = new URL(base);
    url.search = '';
    url.hash = '';
    url.searchParams.set('challenge', String(Math.max(0, Math.round(score))));
    return url.toString();
  } catch {
    return base;
  }
}

export function readChallengeScore(search: string = typeof window !== 'undefined' ? window.location.search : ''): number | null {
  const raw = new URLSearchParams(search).get('challenge');
  if (!raw || !/^\d{1,5}$/.test(raw)) return null;
  return Number(raw);
}

export function challengeText(score: number, title: string): string {
  return `I just scored ${score.toLocaleString('en-IN')} in BHAD-ASS! (${title}). Can you beat me? Then come play it live at the Team Falconrise stall, ${CARNIVAL_CONFIG.eventName}, ${CARNIVAL_CONFIG.eventDate}.`;
}

export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed';

export async function shareOrCopy(data: { title: string; text: string; url: string; file?: File }): Promise<ShareOutcome> {
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share) {
    const payload: ShareData = { title: data.title, text: data.text, url: data.url };
    if (data.file && nav.canShare?.({ files: [data.file] })) payload.files = [data.file];
    try {
      await nav.share(payload);
      return 'shared';
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') return 'cancelled';
      // fall through to copy
    }
  }
  return (await copyText(`${data.text} ${data.url}`)) ? 'copied' : 'failed';
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers / non-secure contexts
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
