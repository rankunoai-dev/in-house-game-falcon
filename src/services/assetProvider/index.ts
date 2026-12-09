import { LocalAssetProvider } from './LocalAssetProvider';
import { SharePointAssetProvider } from './SharePointAssetProvider';
import { AssetProvider } from './types';

export type { AssetProvider } from './types';

/**
 * VITE_ENABLE_BACKEND=true  → SharePointAssetProvider (via our backend).
 * otherwise                 → LocalAssetProvider. Demo masks only appear in
 *                              `npm run dev` or with VITE_DEMO_MASKS=true.
 */
export function createAssetProvider(env: Record<string, unknown> = import.meta.env): AssetProvider {
  if (env.VITE_ENABLE_BACKEND === 'true') {
    return new SharePointAssetProvider((env.VITE_API_BASE_URL as string) || '');
  }
  const demo = env.DEV === true || env.VITE_DEMO_MASKS === 'true';
  return new LocalAssetProvider(demo);
}
