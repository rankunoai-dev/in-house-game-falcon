import { useEffect, useState } from 'react';
import { CHARACTERS, getCharacter } from '../../config/gameConfig';
import { soundEngine } from '../../services/audio/soundEngine';
import { secureShuffle } from '../../utils/random';
import { CharacterId } from '../../types/game';

interface Props {
  /** Changing this key re-shuffles and re-shakes the bowl. */
  shuffleKey: number;
  onChosen: (id: CharacterId) => void;
  reducedMotion: boolean;
}

type Phase = 'shaking' | 'pick' | 'flying' | 'unfolded';

/**
 * Five folded chits. The name-to-chit mapping is shuffled with
 * crypto.getRandomValues, so the pick is genuinely random and invisible.
 */
export function ChitBowl({ shuffleKey, onChosen, reducedMotion }: Props) {
  const [order, setOrder] = useState<CharacterId[]>(() => secureShuffle(CHARACTERS.map((c) => c.id)));
  const [phase, setPhase] = useState<Phase>('shaking');
  const [picked, setPicked] = useState<number | null>(null);

  useEffect(() => {
    setOrder(secureShuffle(CHARACTERS.map((c) => c.id)));
    setPicked(null);
    setPhase('shaking');
    soundEngine.playChitShake();
    const t = window.setTimeout(() => setPhase('pick'), reducedMotion ? 50 : 750);
    return () => window.clearTimeout(t);
  }, [shuffleKey, reducedMotion]);

  const pick = (i: number) => {
    if (phase !== 'pick') return;
    setPicked(i);
    setPhase('flying');
    soundEngine.playDrumroll();
    const fly = reducedMotion ? 50 : 650;
    window.setTimeout(() => {
      setPhase('unfolded');
      soundEngine.playChitSelect();
    }, fly);
    window.setTimeout(() => onChosen(order[i]), fly + (reducedMotion ? 400 : 1100));
  };

  const chosen = picked !== null ? getCharacter(order[picked]) : null;

  return (
    <div className="relative mx-auto flex w-full max-w-md flex-col items-center">
      <p className="mb-3 text-center font-semibold text-fr-cream/85" aria-live="polite">
        {phase === 'shaking' ? 'Shaking the bowl…' : phase === 'pick' ? 'Tap a chit. Fate decides. (Fate is a random number.)' : ' '}
      </p>

      {/* Bowl */}
      <div className="relative h-56 w-72 sm:h-64 sm:w-80" style={phase === 'shaking' ? { animation: 'shake-bowl 650ms ease-in-out' } : undefined}>
        <div className="absolute inset-x-0 top-6 flex justify-center gap-1.5 sm:gap-2" role="group" aria-label="Folded chits">
          {order.map((_, i) => (
            <button
              key={`${shuffleKey}-${i}`}
              type="button"
              onClick={() => pick(i)}
              disabled={phase !== 'pick'}
              aria-label={`Chit ${i + 1}`}
              className="group relative h-24 w-12 cursor-pointer transition-transform duration-300 disabled:cursor-default sm:w-14"
              style={{
                transform: `translateY(${phase === 'shaking' ? 30 : picked === i ? -60 : 0}px) rotate(${(i - 2) * 7}deg)`,
                opacity: picked !== null && picked !== i ? 0.55 : picked === i && phase !== 'pick' ? 0 : 1,
              }}
            >
              <span className="absolute inset-0 rounded-md border-[3px] border-fr-ink bg-fr-cream shadow-[3px_3px_0_#181B20] transition group-hover:-translate-y-2 group-enabled:group-hover:bg-white" />
              <span className="absolute inset-x-1 top-1/2 h-0.5 bg-fr-ink/25" />
              <span className="absolute inset-x-0 top-2 text-center font-display text-lg text-fr-coral">?</span>
            </button>
          ))}
        </div>
        {/* bowl body sits in front of the chits */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 rounded-b-[999px] border-[4px] border-fr-ink bg-gradient-to-b from-fr-coral to-fr-coral-dark shadow-[6px_6px_0_#181B20]">
          <div className="absolute -top-3 left-[-8px] right-[-8px] h-6 rounded-full border-[4px] border-fr-ink bg-gradient-to-b from-fr-gold-light to-fr-gold" />
          <p className="absolute inset-x-0 top-10 text-center font-display text-2xl tracking-widest text-fr-cream/90">CHITS</p>
        </div>
      </div>

      {/* Flying, unfolding chit */}
      {chosen && (phase === 'flying' || phase === 'unfolded') && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-black/40" aria-live="assertive">
          <div style={{ animation: 'chit-fly 600ms cubic-bezier(.2,.9,.3,1.1) both', perspective: 800 }}>
            <div
              className="comic-card flex h-44 w-72 flex-col items-center justify-center px-4"
              style={phase === 'unfolded' ? { animation: 'unfold 380ms ease-out both', transformOrigin: 'top' } : { transform: 'scale(0.4)' }}
            >
              {phase === 'unfolded' ? (
                <>
                  <span className="font-grotesk text-xs font-bold tracking-[0.3em] text-fr-ink/60">TODAY'S TARGET</span>
                  <span className="anim-stamp font-display text-6xl tracking-wide text-fr-coral-dark">{chosen.name}</span>
                </>
              ) : (
                <span className="font-display text-5xl text-fr-coral">?</span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
