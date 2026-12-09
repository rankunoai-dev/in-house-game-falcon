import { CHARACTERS, ROSTER } from '../config/gameConfig';
import { CharacterId } from '../types/game';
import { CharacterAvatar } from './art/CharacterAvatar';

interface Props {
  onPick: (id: CharacterId) => void;
  currentId?: string;
  /** Smaller avatars, for the in-game overlay. */
  compact?: boolean;
}

const DEFAULT_IDS = new Set(CHARACTERS.map((c) => c.id));

/** The five default targets, then everyone from the Trendy Deals list. */
export function TargetGrid({ onPick, currentId, compact = false }: Props) {
  const deals = ROSTER.filter((c) => !DEFAULT_IDS.has(c.id));
  const tile = (on: boolean) =>
    `group relative flex flex-col items-center rounded-2xl border-[3px] border-fr-ink p-1.5 transition hover:-translate-y-0.5 focus-visible:ring-4 focus-visible:ring-fr-yellow ${
      on ? 'bg-fr-yellow/30' : 'bg-fr-cream/10 hover:bg-fr-cream/20'
    }`;

  return (
    <div>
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
          </div>
        </>
      )}
    </div>
  );
}
