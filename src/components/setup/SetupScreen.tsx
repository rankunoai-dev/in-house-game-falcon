import { useEffect, useState } from 'react';
import { ArrowLeft, Shuffle, X } from 'lucide-react';
import { CHARACTERS, DIFFICULTIES, getCharacter } from '../../config/gameConfig';
import { AssetProvider } from '../../services/assetProvider';
import { soundEngine } from '../../services/audio/soundEngine';
import { CharacterId, DifficultyId } from '../../types/game';
import { CharacterAvatar } from '../art/CharacterAvatar';
import { FalconArt } from '../art/FalconArt';
import { CustomTargetForm } from '../CustomTargetForm';
import { CUSTOM_ID } from '../../config/customTarget';
import { TargetGrid } from '../TargetGrid';
import { ChitBowl } from './ChitBowl';
import { ChosenMask, MaskPicker } from './MaskPicker';

export interface SetupResult {
  characterId: CharacterId;
  difficulty: DifficultyId;
  mask: ChosenMask | null;
}

interface Props {
  provider: AssetProvider;
  initial: Partial<SetupResult>;
  reducedMotion: boolean;
  onStart: (r: SetupResult) => void;
  onBack: () => void;
  playerName: string;
}

const DIFF_ICONS: Record<DifficultyId, string> = { intern: '🧃', corporate: '💼', monday: '🔥' };

export function SetupScreen({ provider, initial, reducedMotion, onStart, onBack, playerName }: Props) {
  const [mode, setMode] = useState<'chit' | 'choose' | 'custom'>('chit');
  const [chosen, setChosen] = useState<CharacterId | null>(initial.characterId ?? null);
  const [shuffleKey, setShuffleKey] = useState(0);
  const [reshuffleUsed, setReshuffleUsed] = useState(false);
  const [difficulty, setDifficulty] = useState<DifficultyId>(initial.difficulty ?? 'corporate');
  const [mask, setMask] = useState<ChosenMask | null>(initial.mask ?? null);
  const [masksAvailable, setMasksAvailable] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    provider.masksAvailable().then((ok) => alive && setMasksAvailable(ok));
    return () => {
      alive = false;
    };
  }, [provider]);

  const choose = (id: CharacterId) => {
    setChosen(id);
    soundEngine.playBoing();
  };

  const reshuffle = () => {
    if (reshuffleUsed) return;
    setReshuffleUsed(true);
    setChosen(null);
    setMode('chit');
    setShuffleKey((k) => k + 1);
  };

  const target = chosen ? getCharacter(chosen) : null;
  const others = CHARACTERS.filter((c) => c.id !== chosen);

  return (
    <div className="mx-auto flex min-h-full w-full max-w-5xl flex-col px-4 pb-10 pt-4">
      <header className="mb-4 flex items-center gap-3">
        <button type="button" className="icon-btn" onClick={onBack} aria-label="Back to title">
          <ArrowLeft size={22} />
        </button>
        <div>
          {playerName && <p className="font-grotesk text-xs font-bold tracking-[0.3em] text-fr-gold">PLAYER: {playerName.toUpperCase()}</p>}
          <h1 className="title-3d text-4xl sm:text-5xl">WHO'S IN THE HOT SEAT?</h1>
        </div>
      </header>

      {/* ---------------- Step 1: target ---------------- */}
      {!target && (
        <section className="comic-card-dark p-4 sm:p-6" aria-labelledby="step1">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 id="step1" className="font-display text-2xl tracking-wide text-fr-yellow">
              STEP 1 · PICK YOUR TARGET
            </h2>
            <div className="flex flex-wrap rounded-2xl border-[3px] border-fr-ink bg-fr-ink p-1" role="tablist" aria-label="Selection mode">
              {(['chit', 'choose', 'custom'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={mode === m}
                  onClick={() => setMode(m)}
                  className={`rounded-xl px-3 py-1.5 font-display text-lg tracking-wide transition ${mode === m ? 'bg-fr-yellow text-fr-ink' : 'text-fr-cream/80 hover:text-fr-cream'}`}
                >
                  {m === 'chit' ? '🎟️ PICK A CHIT' : m === 'choose' ? '🎯 CHOOSE MY TARGET' : '✍️ STRESS BUSTER'}
                </button>
              ))}
            </div>
          </div>

          {mode === 'chit' ? (
            <ChitBowl shuffleKey={shuffleKey} onChosen={choose} reducedMotion={reducedMotion} />
          ) : mode === 'choose' ? (
            <TargetGrid onPick={choose} />
          ) : (
            <CustomTargetForm onCreated={() => choose(CUSTOM_ID)} onCancel={() => setMode('choose')} />
          )}
          {reshuffleUsed && <p className="mt-3 text-center text-sm text-fr-cream/70">Free reshuffle used. This pick is final!</p>}
        </section>
      )}

      {/* ---------------- Reveal ---------------- */}
      {target && (
        <section className="comic-card-dark anim-pop relative overflow-hidden p-4 sm:p-6" aria-live="polite">
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-end">
            <div className="relative flex flex-col items-center">
              <span className="anim-stamp absolute -top-2 z-10 rotate-[-6deg] rounded-lg border-[3px] border-fr-ink bg-fr-coral px-3 py-0.5 font-display text-xl tracking-wide text-fr-cream">
                IN THE HOT SEAT
              </span>
              <div className="anim-wobble mt-6">
                <CharacterAvatar profile={target} mood="nervous" size={150} />
              </div>
            </div>
            <div className="flex-1 text-center sm:text-left">
              <p className="font-display text-4xl tracking-wide text-fr-yellow sm:text-5xl">{target.name}!</p>
              <p className="text-fr-cream/85">{target.idleTagline}</p>
              <div className="mt-3 flex flex-wrap justify-center gap-1 sm:justify-start">
                {others.map((o, i) => (
                  <div key={o.id} className="relative flex flex-col items-center" style={{ animation: `float-y 1.2s ${i * 0.15}s ease-in-out infinite` }}>
                    <span className="rounded-full bg-fr-cream px-2 text-[11px] font-bold text-fr-ink">PHEW!</span>
                    <CharacterAvatar profile={o} mood="happy" size={58} showName={false} />
                    <span className="font-display text-base tracking-wide text-fr-cream">{o.name}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="hidden sm:block">
              <FalconArt variant="chaos" pose="celebrate" size={90} flip />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-end">
            {!reshuffleUsed && (
              <button type="button" className="btn btn-sm btn-gold" onClick={reshuffle}>
                <Shuffle size={18} aria-hidden="true" /> RESHUFFLE (1 FREE)
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => {
                setChosen(null);
                setMode('choose');
              }}
            >
              CHOOSE DIRECTLY
            </button>
          </div>
        </section>
      )}

      {/* ---------------- Step 2: difficulty ---------------- */}
      {target && (
        <section className="mt-5" aria-labelledby="step2">
          <h2 id="step2" className="mb-2 font-display text-2xl tracking-wide text-fr-yellow">
            STEP 2 · DIFFICULTY
          </h2>
          <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-labelledby="step2">
            {(Object.keys(DIFFICULTIES) as DifficultyId[]).map((id) => {
              const d = DIFFICULTIES[id];
              const on = difficulty === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => {
                    setDifficulty(id);
                    soundEngine.playClick();
                  }}
                  className={`relative rounded-2xl border-[3px] border-fr-ink p-3 text-left transition ${
                    on ? 'bg-fr-yellow text-fr-ink shadow-[5px_5px_0_#181B20]' : 'bg-fr-cream/10 text-fr-cream hover:bg-fr-cream/15'
                  }`}
                >
                  {on && <span className="absolute right-3 top-2 font-display text-xl" aria-hidden="true">✓</span>}
                  <span className="text-2xl" aria-hidden="true">
                    {DIFF_ICONS[id]}
                  </span>
                  <span className="block font-display text-xl tracking-wide">{d.label}</span>
                  <span className={`block text-sm ${on ? 'text-fr-ink/75' : 'text-fr-cream/70'}`}>"{d.caption}"</span>
                  {id === 'corporate' && <span className="mt-1 inline-block rounded bg-fr-ink px-1.5 text-[10px] font-bold text-fr-yellow">DEFAULT</span>}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* ---------------- Step 3: optional mask ---------------- */}
      {target && masksAvailable && (
        <section className="mt-5" aria-labelledby="step3">
          <h2 id="step3" className="mb-2 font-display text-2xl tracking-wide text-fr-yellow">
            STEP 3 · OPTIONAL DISGUISE
          </h2>
          {mask ? (
            <div className="flex items-center gap-3 rounded-2xl border-[3px] border-fr-ink bg-fr-cream/10 p-3">
              <img src={mask.dataUrl} alt="" className="h-16 w-16" />
              <p className="flex-1">
                <span className="block font-display text-lg tracking-wide">Mask applied</span>
                <span className="text-sm text-fr-cream/70">{mask.displayName}</span>
              </p>
              <button type="button" className="icon-btn" onClick={() => setMask(null)} aria-label="Remove mask">
                <X size={20} />
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-teal w-full sm:w-auto" onClick={() => setPickerOpen(true)}>
              <span className="text-2xl" aria-hidden="true">✋</span> MAKE IT PERSONAL
              <span className="ml-1 rounded-lg border-2 border-fr-ink bg-fr-coral px-2 py-0.5 text-base tracking-wider text-fr-cream">FATAL MODE</span>
            </button>
          )}
        </section>
      )}

      {target && (
        <div className="sticky bottom-3 mt-7 flex justify-center">
          <button
            type="button"
            className="btn btn-primary btn-lg w-full max-w-md anim-pulse-glow"
            onClick={() => {
              soundEngine.unlock();
              onStart({ characterId: target.id, difficulty, mask });
            }}
          >
            🍅 START THROWING
          </button>
        </div>
      )}

      {pickerOpen && (
        <MaskPicker
          provider={provider}
          onClose={() => setPickerOpen(false)}
          onConfirm={(m) => {
            setMask(m);
            setPickerOpen(false);
          }}
        />
      )}
    </div>
  );
}
