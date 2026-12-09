import { MemeAssetEntry, MemeCategory } from '../../types/game';
import { AssetProvider } from '../assetProvider/types';

/**
 * Picks which (if any) meme reaction to show for a game event.
 *  - Per-meme cooldowns and trigger probability
 *  - A global cooldown so memes never interrupt every throw
 *  - Never the same meme twice in a row (when the category has alternatives)
 *  - Weighted random selection by priority
 *  - `force` (e.g. golden tomato) bypasses the global cooldown and probability roll
 */
export class MemeEngine {
  private memes: MemeAssetEntry[] = [];
  private lastTriggeredById = new Map<string, number>();
  private lastMemeId: string | null = null;
  private lastGlobalTrigger = Number.NEGATIVE_INFINITY;
  private failedUrls = new Set<string>();

  constructor(
    private globalCooldownMs = 2600,
    private rng: () => number = Math.random
  ) {}

  async init(provider: AssetProvider) {
    this.setMemes(await provider.getMemeManifest());
  }

  setMemes(memes: MemeAssetEntry[]) {
    this.memes = memes.filter((m) => m.enabled && m.approved);
  }

  /** Called by the UI when a media file fails to load, so it is not picked again. */
  markBroken(url: string) {
    this.failedUrls.add(url);
  }

  pickMeme(category: MemeCategory, now = Date.now(), force = false): MemeAssetEntry | null {
    if (!force && now - this.lastGlobalTrigger < this.globalCooldownMs) return null;

    const inCategory = this.memes.filter((m) => m.category === category && !(m.url && this.failedUrls.has(m.url)));
    if (inCategory.length === 0) return null;

    const candidates = inCategory.filter((m) => {
      if (inCategory.length > 1 && m.id === this.lastMemeId) return false;
      const lastUsed = this.lastTriggeredById.get(m.id) ?? Number.NEGATIVE_INFINITY;
      if (now - lastUsed < m.cooldownMs) return false;
      return force || this.rng() <= m.probability;
    });
    if (candidates.length === 0) return null;

    const totalWeight = candidates.reduce((acc, m) => acc + Math.max(1, m.priority), 0);
    let roll = this.rng() * totalWeight;
    let chosen = candidates[candidates.length - 1];
    for (const item of candidates) {
      roll -= Math.max(1, item.priority);
      if (roll <= 0) {
        chosen = item;
        break;
      }
    }

    this.lastTriggeredById.set(chosen.id, now);
    this.lastMemeId = chosen.id;
    this.lastGlobalTrigger = now;
    return chosen;
  }

  resetCooldowns() {
    this.lastTriggeredById.clear();
    this.lastMemeId = null;
    this.lastGlobalTrigger = Number.NEGATIVE_INFINITY;
  }
}
