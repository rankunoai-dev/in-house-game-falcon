import { WEAPONS, WEAPON_ORDER } from '../../config/gameConfig';
import { WeaponId } from '../../types/game';

interface Props {
  selected: WeaponId;
  goldenCharges: number;
  onSelect: (id: WeaponId) => void;
  showThrowButton: boolean;
  onThrow: () => void;
  disabled: boolean;
}

export function WeaponTray({ selected, goldenCharges, onSelect, showThrowButton, onThrow, disabled }: Props) {
  return (
    <div className="border-t-[3px] border-fr-ink bg-gradient-to-b from-fr-ink-2 to-fr-ink px-2 py-2">
      <div className="mx-auto flex max-w-4xl items-stretch gap-1.5 overflow-x-auto pb-0.5 sm:gap-2" role="radiogroup" aria-label="Choose your throwable">
        {WEAPON_ORDER.map((id, i) => {
          const w = WEAPONS[id];
          const golden = id === 'golden_tomato';
          const locked = golden && goldenCharges <= 0;
          const on = selected === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={`${w.name}${locked ? ' (locked: land a 3-hit combo)' : ''}. Key ${i + 1}`}
              disabled={locked || disabled}
              onClick={() => onSelect(id)}
              title={w.description}
              className={`relative flex min-w-[64px] flex-1 flex-col items-center rounded-xl border-[3px] px-1 py-1 transition sm:min-w-[84px] ${
                on
                  ? 'border-fr-ink bg-fr-yellow text-fr-ink shadow-[0_4px_0_#B98A1F]'
                  : locked
                    ? 'border-fr-cream/15 bg-fr-cream/5 text-fr-cream/40'
                    : 'border-fr-cream/25 bg-fr-cream/10 text-fr-cream hover:bg-fr-cream/20'
              } ${golden && !locked ? 'anim-pulse-glow' : ''}`}
            >
              <span className="absolute left-1 top-0.5 font-grotesk text-[10px] font-bold opacity-60" aria-hidden="true">
                {i + 1}
              </span>
              <span className="text-2xl leading-tight sm:text-3xl" aria-hidden="true">
                {locked ? '🔒' : w.emoji}
              </span>
              <span className="whitespace-nowrap font-display text-[13px] tracking-wide sm:text-sm">{golden ? (locked ? 'COMBO ×3' : `GOLD ×${goldenCharges}`) : w.name}</span>
            </button>
          );
        })}
        {showThrowButton && (
          <button type="button" className="btn btn-primary min-w-[88px]" onClick={onThrow} disabled={disabled}>
            THROW!
          </button>
        )}
      </div>
    </div>
  );
}
