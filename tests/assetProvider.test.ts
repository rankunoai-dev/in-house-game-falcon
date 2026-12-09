import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAssetProvider } from '../src/services/assetProvider';
import { DEMO_MASKS, LocalAssetProvider, filterMasks } from '../src/services/assetProvider/LocalAssetProvider';
import { SharePointAssetProvider } from '../src/services/assetProvider/SharePointAssetProvider';

afterEach(() => vi.unstubAllGlobals());

describe('asset providers', () => {
  it('local provider only returns approved, enabled masks and needs 2+ letters', async () => {
    const p = new LocalAssetProvider(true);
    expect(await p.searchApprovedMasks('d')).toEqual([]);
    const found = await p.searchApprovedMasks('demo');
    expect(found.length).toBeGreaterThan(0);
    expect(found.every((x) => x.consentStatus === 'approved' && x.enabled)).toBe(true);
    expect(found.find((x) => x.displayName.includes('Pending'))).toBeUndefined();
  });

  it('search is case-insensitive and partial', () => {
    expect(filterMasks(DEMO_MASKS, 'CAPTAIN').length).toBe(1);
    expect(filterMasks(DEMO_MASKS, 'follow').length).toBe(1);
  });

  it('an unapproved mask can never be fetched', async () => {
    const p = new LocalAssetProvider(true);
    expect(await p.getMaskImageUrl('demo-mask-04')).toBeNull();
  });

  it('demo masks are off unless explicitly enabled', async () => {
    const p = new LocalAssetProvider(false);
    expect(await p.masksAvailable()).toBe(false);
    expect(await p.searchApprovedMasks('demo')).toEqual([]);
    expect(await createAssetProvider({ DEV: false }).masksAvailable()).toBe(false);
    expect(await createAssetProvider({ DEV: true }).masksAvailable()).toBe(true);
  });

  it('SharePoint mode with an unreachable backend: masks disabled, memes fall back to built-ins', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const p = new SharePointAssetProvider();
    expect(await p.masksAvailable()).toBe(false);
    expect(await p.searchApprovedMasks('demo')).toEqual([]);
    expect(await p.getMaskImageUrl('demo-mask-01')).toBeNull();
    expect((await p.getMemeManifest()).length).toBeGreaterThan(0);
  });

  it('SharePoint mode filters anything unapproved the backend might send', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        const body = url.includes('status')
          ? { enabled: true }
          : { masks: [{ assetId: 'x', displayName: 'Revoked Person', consentStatus: 'revoked', enabled: true }] };
        return { ok: true, json: async () => body } as Response;
      })
    );
    const p = new SharePointAssetProvider();
    expect(await p.searchApprovedMasks('revoked')).toEqual([]);
  });
});
