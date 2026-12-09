import { ApprovedMaskEntry, MemeAssetEntry } from '../../types/game';

/**
 * Where approved assets come from.
 *  - LocalAssetProvider: built-in fictional/placeholder assets, no backend.
 *  - SharePointAssetProvider: talks only to our own backend (/api/...), which
 *    holds the Microsoft Graph credentials server-side.
 */
export interface AssetProvider {
  readonly mode: 'local' | 'sharepoint';
  getMemeManifest(): Promise<MemeAssetEntry[]>;
  /** Whether the custom-mask feature may be offered at all (auth + config). */
  masksAvailable(): Promise<boolean>;
  /** Search approved, opted-in display names only. Never the whole directory. */
  searchApprovedMasks(query: string): Promise<ApprovedMaskEntry[]>;
  /** A URL the browser may load once (data URL locally, short-lived signed URL remotely). */
  getMaskImageUrl(assetId: string): Promise<string | null>;
}

export const MASK_SEARCH_MIN_CHARS = 2;
export const MASK_SEARCH_MAX_RESULTS = 8;
