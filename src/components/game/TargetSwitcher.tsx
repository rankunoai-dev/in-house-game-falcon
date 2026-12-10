import { useEffect, useRef, useState } from 'react';
import { CARNIVAL_CONFIG, DEFAULT_IDS, getCharacter } from '../../config/gameConfig';
import { soundEngine } from '../../services/audio/soundEngine';
import { secureRandomInt } from '../../utils/random';
import { TargetGrid } from '../TargetGrid';

interface Props {
  currentId: string;
  paused: boolean;
  onPick: (id: string) => void;
}

/** A random one of the five defaults: used for "Surprise me" and when time runs out. */
function randomDefault(): string {
  return DEFAULT_IDS[secureRandomInt(DEFAULT_IDS.length)];
}

/** After every hit: pick the next person, keep the same one, or let the timer pick a default. */
export function TargetSwitcher({ currentId, paused, onPick }: Props) {
  const [left, setLeft] = useState<number>(CARNIVAL_CONFIG.chooseTargetSeconds);
  const done = useRef(false);
  const [typing, setTyping] = useState(false);
  const current = getCharacter(currentId);

  const pick = (id: string) => {
    if (done.current) return;
    done.current = true;
    soundEngine.playClick();
    onPick(id);
  };

  useEffect(() => {
    if (paused || typing) return;
    if (left <= 0) {
      pick(randomDefault());
      return;
    }
    const t = window.setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, paused, typing]);

  return (
    <div className="absolute inset-0 z-40 flex items-start justify-center overflow-y-auto bg-fr-ink/80 p-3 backdrop-blur-sm sm:items-center">
      <div className="comic-card-dark anim-pop w-full max-w-3xl p-4 sm:p-5" role="dialog" aria-modal="true" aria-labelledby="switch-title">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="switch-title" className="font-display text-3xl tracking-wide text-fr-yellow">
            🎯 BULLSEYE! WHO'S NEXT?
          </h2>
          <span className="rounded-full border-[3px] border-fr-ink bg-fr-cream px-3 py-0.5 font-display text-lg text-fr-ink" aria-live="polite">
            {typing ? 'Take your time ✍️' : `Auto-pick in ${left}s`}
          </span>
        </div>
        <div className="mb-4 flex flex-wrap gap-2">
          <button type="button" className="btn btn-gold btn-sm" onClick={() => pick(currentId)} autoFocus>
            KEEP {current.name.toUpperCase()}
          </button>
          <button type="button" className="btn btn-teal btn-sm" onClick={() => pick(randomDefault())}>
            🎲 SURPRISE ME
          </button>
        </div>
        <TargetGrid compact currentId={currentId} onPick={pick} onFormOpenChange={setTyping} />
      </div>
    </div>
  );
}
