import { useEffect, useState } from 'react';
import { CUSTOM_ID, getCommunityBusters, onCommunityChange } from '../config/customTarget';
import { CHARACTERS, ROSTER, busterProfile, customProfile } from '../config/gameConfig';
import { refreshCommunityBusters } from '../services/busters';
import { CharacterId } from '../types/game';
import { CharacterAvatar } from './art/CharacterAvatar';
import { CustomTargetForm } from './CustomTargetForm';

interface Props {
  onPick: (id: CharacterId) => void;
  currentId?: string;
  /** Smaller avatars, for the in-game overlay. */
  compact?: boolean;
  /** Told when the Stress Buster form opens or closes (the in-game auto-pick waits while typing). */
  onFormOpenChange?: (open: boolean) => void;
}

const DEFAULT_IDS = new Set(CHARACTERS.map((c) => c.id));

/** Stress Buster (your own target), the five default targets, then everyone from the Trendy Deals list. */
export function TargetGrid({ onPick, currentId, compact = false, onFormOpenChange }: Props) {
  const [formOpen, setFormOpenState] = useState(false);
  const setFormOpen = (open: boolean) => {
    setFormOpenState(open);
    onFormOpenChange?.(open);
  };
  const custom = customProfile();
  const [community, setCommunity] = useState(getCommunityBusters);
  useEffect(() => {
    const off = onCommunityChange(() => setCommunity(getCommunityBusters()));
    void refreshCommunityBusters();
    return off;
  }, []);
  const deals = ROSTER.filter((c) => !DEFAULT_IDS.has(c.id));
  // Shared by other players; the customer's own buster is already shown at the top.
  const shared = community.filter((b) => b.name.toLowerCase() !== custom?.name.toLowerCase()).map(busterProfile);
  const tile = (on: boolean) =>
    `group relative flex flex-col items-center rounded-2xl border-[3px] border-fr-ink p-1.5 transition hover:-translate-y-0.5 focus-visible:ring-4 focus-visible:ring-fr-yellow ${
      on ? 'bg-fr-yellow/30' : 'bg-fr-cream/10 hover:bg-fr-cream/20'
    }`;

  return (
    <div>
      {formOpen ? (
        <div className="mb-4">
          <CustomTargetForm
            onCancel={() => setFormOpen(false)}
            onCreated={() => {
              setFormOpen(false);
              onPick(CUSTOM_ID);
            }}
          />
        </div>
      ) : (
        <div className="mb-4 flex flex-wrap items-stretch gap-2">
          {custom && (
            <button type="button" onClick={() => onPick(CUSTOM_ID)} className={`${tile(currentId === CUSTOM_ID)} min-w-28`} aria-label={`Choose ${custom.name}`}>
              {currentId === CUSTOM_ID && <span className="absolute right-1 top-1 rounded bg-fr-ink px-1 text-[10px] font-bold text-fr-yellow">NOW</span>}
              <CharacterAvatar profile={custom} mood="smug" size={compact ? 58 : 72} showName={false} />
              <span className="mt-0.5 text-center font-display text-lg leading-tight tracking-wide text-fr-cream sm:text-xl">{custom.name}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setFormOpen(true)}
            className="flex flex-1 flex-col items-center justify-center rounded-2xl border-[3px] border-dashed border-fr-yellow bg-fr-coral/25 px-4 py-3 text-center transition hover:-translate-y-0.5 hover:bg-fr-coral/40 focus-visible:ring-4 focus-visible:ring-fr-yellow"
          >
            <span className="font-display text-2xl tracking-wide text-fr-yellow">✍️ {custom ? 'EDIT YOUR STRESS BUSTER' : 'STRESS BUSTER: ENTER ANY NAME'}</span>
            <span className="text-sm text-fr-cream/85">Type a name + your anger words, and start releasing your stress!</span>
          </button>
        </div>
      )}

      <h3 className="mb-2 font-display text-xl tracking-wide text-fr-cream">THE USUAL SUSPECTS</h3>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {CHARACTERS.map((c) => (
          <button key={c.id} type="button" onClick={() => onPick(c.id)} className={tile(c.id === currentId)} aria-label={`Choose ${c.name}`} aria-current={c.id === currentId || undefined}>
            {c.id === currentId && <span className="absolute right-1 top-1 rounded bg-fr-ink px-1 text-[10px] font-bold text-fr-yellow">NOW</span>}
            <CharacterAvatar profile={c} mood="smug" size={compact ? 70 : 96} showName={false} />
            <span className="mt-0.5 text-center font-display text-xl leading-tight tracking-wide text-fr-cream sm:text-2xl">{c.name}</span>
          </button>
        ))}
      </div>

      {deals.length > 0 && (
        <>
          <h3 className="mb-2 mt-4 font-display text-xl tracking-wide text-fr-coral">🔥 TRENDY DEALS</h3>
          <p className="-mt-1 mb-2 text-xs text-fr-cream/65">Hit them to unlock their famous line.</p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {deals.map((c) => (
              <button key={c.id} type="button" onClick={() => onPick(c.id)} className={tile(c.id === currentId)} aria-label={`Choose ${c.name}`} aria-current={c.id === currentId || undefined}>
                {c.id === currentId && <span className="absolute right-1 top-1 rounded bg-fr-ink px-1 text-[10px] font-bold text-fr-yellow">NOW</span>}
                <CharacterAvatar profile={c} mood="smug" size={compact ? 58 : 72} showName={false} />
                <span className="mt-0.5 text-center font-display text-lg leading-tight tracking-wide text-fr-cream sm:text-xl">{c.name}</span>
              </button>
            ))}
            {shared.map((c) => (
              <button key={c.id} type="button" onClick={() => onPick(c.id)} className={tile(c.id === currentId)} aria-label={`Choose ${c.name}, a community Stress Buster`} aria-current={c.id === currentId || undefined}>
                {c.id === currentId && <span className="absolute right-1 top-1 rounded bg-fr-ink px-1 text-[10px] font-bold text-fr-yellow">NOW</span>}
                <span className="absolute left-1 top-1 z-10 rounded bg-fr-coral px-1 text-[10px] font-bold text-fr-cream" title="Added by a player">✍️ NEW</span>
                <CharacterAvatar profile={c} mood="smug" size={compact ? 58 : 72} showName={false} />
                <span className="mt-0.5 text-center font-display text-lg leading-tight tracking-wide text-fr-cream sm:text-xl">{c.name}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
