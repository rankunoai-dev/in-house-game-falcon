import { ApprovedMaskEntry, MemeAssetEntry } from '../../types/game';
import { DEFAULT_LOCAL_MEMES, LocalAssetProvider, isSelectableMask } from './LocalAssetProvider';
import { AssetProvider, MASK_SEARCH_MAX_RESULTS, MASK_SEARCH_MIN_CHARS } from './types';

/**
 * Talks ONLY to our own backend (server/). Microsoft Graph credentials,
 * tokens and SharePoint paths never reach the browser.
 *
 * Failure behaviour:
 *  - Memes fall back to the built-in comic cards.
 *  - Masks are DISABLED (never fall back to demo data): an unreachable or
 *    unauthorised backend must not show anyone in the picker.
 */
export class SharePointAssetProvider implements AssetProvider {
  readonly mode = 'sharepoint' as const;
  private local = new LocalAssetProvider(false);
  private maskStatus: Promise<boolean> | null = null;

  constructor(private readonly baseUrl = '') {}

  private async getJson<T>(path: string): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, { credentials: 'include', headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  }

  async getMemeManifest(): Promise<MemeAssetEntry[]> {
    try {
      const data = await this.getJson<{ memes?: MemeAssetEntry[] }>('/api/assets/memes');
      const remote = (data.memes ?? []).filter((m) => m.enabled && m.approved);
      // Remote memes add to (not replace) the built-in cards, so every category stays covered.
      return remote.length ? [...remote, ...DEFAULT_LOCAL_MEMES] : this.local.getMemeManifest();
    } catch {
      return this.local.getMemeManifest();
    }
  }

  masksAvailable(): Promise<boolean> {
    if (!this.maskStatus) {
      this.maskStatus = this.getJson<{ enabled?: boolean }>('/api/assets/masks/status')
        .then((d) => d.enabled === true)
        .catch(() => false);
    }
    return this.maskStatus;
  }

  async searchApprovedMasks(query: string): Promise<ApprovedMaskEntry[]> {
    if (query.trim().length < MASK_SEARCH_MIN_CHARS) return [];
    if (!(await this.masksAvailable())) return [];
    try {
      const data = await this.getJson<{ masks?: ApprovedMaskEntry[] }>(`/api/assets/masks?q=${encodeURIComponent(query.trim())}`);
      return (data.masks ?? []).filter(isSelectableMask).slice(0, MASK_SEARCH_MAX_RESULTS);
    } catch {
      return [];
    }
  }

  async getMaskImageUrl(assetId: string): Promise<string | null> {
    if (!(await this.masksAvailable())) return null;
    try {
      const data = await this.getJson<{ signedUrl?: string }>(`/api/assets/masks/${encodeURIComponent(assetId)}`);
      if (!data.signedUrl) return null;
      return data.signedUrl.startsWith('http') ? data.signedUrl : `${this.baseUrl}${data.signedUrl}`;
    } catch {
      return null;
    }
  }
}
