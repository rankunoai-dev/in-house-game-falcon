import { KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { Loader2, Search, ShieldCheck } from 'lucide-react';
import { AssetProvider } from '../../services/assetProvider';
import { MASK_SEARCH_MIN_CHARS } from '../../services/assetProvider/types';
import { buildPaperMask } from '../../services/maskProcessor';
import { ApprovedMaskEntry } from '../../types/game';
import { Modal } from '../ui/Modal';

export interface ChosenMask {
  assetId: string;
  displayName: string;
  dataUrl: string;
}

interface Props {
  provider: AssetProvider;
  onConfirm: (m: ChosenMask) => void;
  onClose: () => void;
}

/**
 * "Whose mask should we use?" Searches ONLY approved, opted-in colleagues.
 * No uploads, no browsing the directory, nothing stored after the round.
 */
export function MaskPicker({ provider, onConfirm, onClose }: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ApprovedMaskEntry[]>([]);
  const [active, setActive] = useState(-1);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<ApprovedMaskEntry | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listId = useId();
  const reqId = useRef(0);

  useEffect(() => {
    if (selected) return;
    const q = query.trim();
    if (q.length < MASK_SEARCH_MIN_CHARS) {
      setResults([]);
      setActive(-1);
      return;
    }
    const id = ++reqId.current;
    setSearching(true);
    const t = window.setTimeout(async () => {
      const found = await provider.searchApprovedMasks(q);
      if (id !== reqId.current) return;
      setResults(found);
      setActive(found.length ? 0 : -1);
      setSearching(false);
    }, 220);
    return () => window.clearTimeout(t);
  }, [query, provider, selected]);

  const choose = async (entry: ApprovedMaskEntry) => {
    setSelected(entry);
    setQuery(entry.displayName);
    setResults([]);
    setError(null);
    setPreview(null);
    setLoadingPreview(true);
    try {
      const url = await provider.getMaskImageUrl(entry.assetId);
      if (!url) throw new Error('unavailable');
      setPreview(await buildPaperMask(url));
    } catch {
      setError('That photo could not be loaded, so the cartoon face will be used instead.');
    } finally {
      setLoadingPreview(false);
    }
  };

  const clear = () => {
    setSelected(null);
    setPreview(null);
    setError(null);
    setQuery('');
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!results.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => (a + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => (a - 1 + results.length) % results.length);
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault();
      void choose(results[active]);
    }
  };

  const showList = !selected && results.length > 0;
  const noMatches = !selected && !searching && query.trim().length >= MASK_SEARCH_MIN_CHARS && results.length === 0;

  return (
    <Modal title="MAKE IT PERSONAL" onClose={onClose}>
      <label htmlFor={`${listId}-input`} className="mb-1 block font-display text-xl tracking-wide">
        Whose mask should we use?
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fr-ink/50" size={20} aria-hidden="true" />
        <input
          id={`${listId}-input`}
          type="text"
          role="combobox"
          aria-expanded={showList}
          aria-controls={`${listId}-list`}
          aria-activedescendant={showList && active >= 0 ? `${listId}-opt-${active}` : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(e) => {
            setSelected(null);
            setPreview(null);
            setError(null);
            setQuery(e.target.value);
          }}
          onKeyDown={onKeyDown}
          placeholder="Start typing a name…"
          className="w-full rounded-xl border-[3px] border-fr-ink bg-white py-3 pl-10 pr-10 text-lg outline-none focus:ring-4 focus:ring-fr-yellow"
        />
        {searching && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin" size={20} aria-label="Searching" />}
      </div>

      {showList && (
        <ul id={`${listId}-list`} role="listbox" className="mt-2 max-h-56 overflow-y-auto rounded-xl border-[3px] border-fr-ink bg-white">
          {results.map((r, i) => (
            <li
              key={r.assetId}
              id={`${listId}-opt-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseEnter={() => setActive(i)}
              onClick={() => void choose(r)}
              className={`cursor-pointer px-3 py-2 ${i === active ? 'bg-fr-yellow' : ''}`}
            >
              <span className="font-semibold">{r.displayName}</span>
              {r.department && <span className="ml-2 text-sm text-fr-ink/60">· {r.department}</span>}
            </li>
          ))}
        </ul>
      )}
      {noMatches && <p className="mt-2 text-sm text-fr-ink/70">No opted-in colleague matches that name.</p>}
      {query.trim().length > 0 && query.trim().length < MASK_SEARCH_MIN_CHARS && !selected && (
        <p className="mt-2 text-sm text-fr-ink/60">Type at least {MASK_SEARCH_MIN_CHARS} letters.</p>
      )}

      {selected && (
        <div className="mt-4 flex items-center gap-4 rounded-2xl border-[3px] border-fr-ink bg-white/70 p-3">
          <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-full bg-fr-teal/15">
            {loadingPreview ? (
              <Loader2 className="animate-spin" size={32} aria-label="Preparing mask" />
            ) : preview ? (
              <img src={preview} alt={`Paper mask preview for ${selected.displayName}`} className="h-28 w-28 anim-pop" />
            ) : (
              <span className="text-5xl" aria-hidden="true">🙂</span>
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate font-display text-xl tracking-wide">{selected.displayName}</p>
            {error ? <p className="text-sm text-fr-coral-dark">{error}</p> : <p className="text-sm text-fr-ink/65">A paper mask, cut and stuck on the target. Splats wipe off.</p>}
          </div>
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          className="btn btn-primary flex-1"
          disabled={!selected || !preview || loadingPreview}
          onClick={() => selected && preview && onConfirm({ assetId: selected.assetId, displayName: selected.displayName, dataUrl: preview })}
        >
          USE THIS MASK
        </button>
        <button type="button" className="btn btn-sm btn-gold" onClick={clear} disabled={!query && !selected}>
          CLEAR
        </button>
        <button type="button" className="btn btn-sm btn-teal" onClick={onClose}>
          CANCEL
        </button>
      </div>

      <p className="mt-4 flex gap-2 text-xs text-fr-ink/60">
        <ShieldCheck size={16} className="shrink-0" aria-hidden="true" />
        Only colleagues who opted in appear here. Photos are never saved, shared, put on result cards or shown on leaderboards. Want yours
        removed? Ask Team Falconrise.
      </p>
    </Modal>
  );
}
