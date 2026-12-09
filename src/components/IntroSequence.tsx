import { DISCLAIMER_EXTRA } from '../config/trendyDeals';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Settings, Volume2, VolumeX } from 'lucide-react';
import { CARNIVAL_CONFIG } from '../config/gameConfig';
import { isSoundOn, useSoundPrefs } from '../hooks/useSoundPrefs';
import { soundEngine } from '../services/audio/soundEngine';
import { FalconArt } from './art/FalconArt';

type Stage = 'curtain' | 'peek' | 'rope' | 'fall' | 'lines' | 'reveal';

const LINES = ['TOO MANY MEETINGS?', 'TOO MANY DEADLINES?', 'TOO MANY FOLLOW-UPS?', 'WE HAVE A SOLUTION.'];
const PROPS = ['🍅', '🥚', '📄', '🍅', '🔴', '🗒️', '🍅', '🎨'];

interface Props {
  reducedMotion: boolean;
  challengeScore: number | null;
  onStart: () => void;
  onHowTo: () => void;
  onSettings: () => void;
  onAdmin: () => void;
  /** Skip the curtain animation and show the title screen at once (returning visitors / next customer). */
  instant?: boolean;
}

export function IntroSequence({ reducedMotion, challengeScore, onStart, onHowTo, onSettings, onAdmin, instant = false }: Props) {
  const skipAnimation = reducedMotion || instant;
  const [stage, setStage] = useState<Stage>(skipAnimation ? 'reveal' : 'curtain');
  const [lineIndex, setLineIndex] = useState(skipAnimation ? LINES.length - 1 : -1);
  const [prefs, setPrefs] = useSoundPrefs();
  const timers = useRef<number[]>([]);

  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };

  const skip = useCallback(() => {
    clearTimers();
    setLineIndex(LINES.length - 1);
    setStage('reveal');
  }, []);

  useEffect(() => {
    if (skipAnimation) return;
    const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
    at(450, () => setStage('peek'));
    at(1500, () => setStage('rope'));
    at(2900, () => {
      setStage('fall');
      soundEngine.playCurtainFall();
    });
    at(3700, () => setStage('lines'));
    LINES.forEach((_, i) => at(3800 + i * 760, () => setLineIndex(i)));
    at(3800 + LINES.length * 760 + 500, () => setStage('reveal'));
    return clearTimers;
    // The animation runs once, on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Any key skips the intro
  useEffect(() => {
    if (stage === 'reveal') return;
    const onKey = (e: KeyboardEvent) => {
      if (['Enter', ' ', 'Escape'].includes(e.key)) skip();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage, skip]);

  const soundOn = isSoundOn(prefs);
  const toggleSound = () => {
    soundEngine.unlock();
    if (soundOn) setPrefs({ musicEnabled: false, sfxEnabled: false });
    else {
      setPrefs({ musicEnabled: true, sfxEnabled: true, masterVolume: prefs.masterVolume || 0.7 });
      soundEngine.playBoing();
    }
  };

  const curtainVisible = stage === 'curtain' || stage === 'peek' || stage === 'rope' || stage === 'fall';

  return (
    <div className="relative flex min-h-full flex-col overflow-hidden">
      {/* ---------- Stall backdrop (revealed behind the curtain) ---------- */}
      <div className="pointer-events-none absolute inset-x-0 top-0">
        <div className="h-4 bg-fr-gold" />
        <div className="canopy-strip h-20 sm:h-24" />
        <div className="bulb-row -mt-3 h-5" />
      </div>

      {/* ---------- Taglines ---------- */}
      {stage === 'lines' && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 px-4 text-center" aria-live="polite">
          {LINES.map((l, i) =>
            i <= lineIndex ? (
              <p
                key={l}
                className={`anim-stamp font-display tracking-wide ${
                  i === LINES.length - 1 ? 'title-3d mt-4 text-5xl sm:text-7xl' : 'text-4xl text-fr-cream sm:text-6xl'
                }`}
                style={{ transform: `rotate(${i % 2 ? 2 : -2}deg)` }}
              >
                {l}
              </p>
            ) : null
          )}
        </div>
      )}

      {/* ---------- Reveal ---------- */}
      {stage === 'reveal' && (
        <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-4 pb-8 pt-28 text-center sm:pt-32">
          <p className="anim-pop mb-2 rounded-full border-2 border-fr-gold/60 bg-fr-ink/60 px-4 py-1 font-grotesk text-xs font-bold tracking-[0.25em] text-fr-gold sm:text-sm">
            {CARNIVAL_CONFIG.presentedBy} PRESENTS
          </p>

          <div className="relative my-2 w-full">
            {/* bouncing props around the title */}
            <div className="pointer-events-none absolute inset-0" aria-hidden="true">
              {PROPS.map((p, i) => (
                <span
                  key={i}
                  className="absolute text-3xl sm:text-4xl"
                  style={{
                    left: `${4 + i * 12.5}%`,
                    top: i % 2 ? '72%' : '4%',
                    animation: `bounce-prop ${1.1 + (i % 3) * 0.25}s ${i * 0.13}s infinite`,
                  }}
                >
                  {p}
                </span>
              ))}
            </div>
            <div className="flex items-end justify-center gap-1 sm:gap-6">
              <div className="hidden shrink-0 sm:block" style={{ animation: 'peek-left 600ms ease-out both' }}>
                <FalconArt variant="mastermind" pose="point" size={110} />
              </div>
              <h1 className="title-3d anim-pop py-6 text-[22vw] leading-none sm:text-[150px]">BHAD-ASS!</h1>
              <div className="hidden shrink-0 sm:block" style={{ animation: 'peek-right 600ms ease-out both' }}>
                <FalconArt variant="chaos" pose="celebrate" size={110} flip />
              </div>
            </div>
          </div>

          <p className="anim-pop font-display text-2xl tracking-[0.08em] text-fr-cream sm:text-4xl" style={{ animationDelay: '150ms' }}>
            {CARNIVAL_CONFIG.subtitle}
          </p>

          {/* Falcon introductions */}
          <div className="mt-5 flex w-full max-w-2xl flex-col gap-2 text-left sm:flex-row">
            <div className="anim-pop flex flex-1 items-center gap-2" style={{ animationDelay: '350ms' }}>
              <FalconArt variant="mastermind" size={48} className="shrink-0 sm:hidden" />
              <p className="comic-card flex-1 px-3 py-2 text-sm font-semibold sm:text-base">
                <span className="block font-display text-xs tracking-widest text-fr-teal">THE MASTERMIND</span>
                Welcome to Falconrise's officially unofficial stress-management programme.
              </p>
            </div>
            <div className="anim-pop flex flex-1 items-center gap-2" style={{ animationDelay: '700ms' }}>
              <p className="comic-card flex-1 px-3 py-2 text-sm font-semibold sm:text-base">
                <span className="block font-display text-xs tracking-widest text-fr-coral-dark">THE CHAOS AGENT</span>
                TOMATOES!!! WE HAVE TOMATOES!!! 🍅
              </p>
              <FalconArt variant="chaos" size={48} className="shrink-0 sm:hidden" flip />
            </div>
          </div>

          {challengeScore !== null && (
            <div className="anim-pop mt-5 rounded-2xl border-[3px] border-fr-ink bg-fr-yellow px-4 py-2 font-display text-xl tracking-wide text-fr-ink shadow-[4px_4px_0_#181B20]">
              🏆 A colleague scored {challengeScore.toLocaleString('en-IN')}. Can you beat it?
            </div>
          )}

          <div className="mt-7 flex w-full max-w-md flex-col items-stretch gap-3">
            <button
              type="button"
              className="btn btn-primary btn-lg anim-pulse-glow"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playChitSelect();
                onStart();
              }}
            >
              LET THE MADNESS BEGIN
            </button>
            <div className="flex gap-3">
              <button type="button" className="btn btn-gold flex-1" onClick={onHowTo}>
                <BookOpen size={20} aria-hidden="true" /> HOW TO PLAY
              </button>
              <button type="button" className="btn btn-teal flex-1" onClick={toggleSound} aria-pressed={soundOn}>
                {soundOn ? <Volume2 size={20} aria-hidden="true" /> : <VolumeX size={20} aria-hidden="true" />}
                SOUND {soundOn ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          <p className="mt-6 font-grotesk text-xs font-bold tracking-[0.2em] text-fr-gold/90 sm:text-sm">
            LIVE AT {CARNIVAL_CONFIG.eventName} · {CARNIVAL_CONFIG.eventDay} {CARNIVAL_CONFIG.eventDate}
          </p>
        </main>
      )}

      {/* ---------- Curtain ---------- */}
      {curtainVisible && (
        <div
          className="absolute inset-0 z-20"
          style={stage === 'fall' ? { animation: 'curtain-fall 900ms cubic-bezier(.5,0,.75,0) forwards' } : undefined}
          aria-hidden="true"
        >
          <div
            className="absolute inset-0"
            style={{
              background:
                'repeating-linear-gradient(90deg, #8f1d2c 0 22px, #b3263a 22px 48px, #c7414a 48px 60px, #9e2033 60px 84px)',
              boxShadow: 'inset 0 -60px 80px rgba(0,0,0,0.5)',
            }}
          />
          <div className="absolute inset-y-0 left-1/2 w-1 -translate-x-1/2 bg-black/40" />
          {/* valance */}
          <div className="absolute inset-x-0 top-0 h-24 border-b-4 border-fr-ink bg-gradient-to-b from-fr-gold-light to-fr-gold">
            <div className="flex h-full items-center justify-center font-display text-3xl tracking-[0.2em] text-fr-ink/80 sm:text-4xl">
              ★ FALCONRISE ★
            </div>
          </div>
          {/* the wrong rope */}
          <div className="absolute right-[12%] top-24 flex flex-col items-center" style={stage === 'rope' || stage === 'fall' ? { animation: 'rope-pull 700ms 500ms ease-in-out both' } : undefined}>
            <div className="h-44 w-2 bg-fr-gold" />
            <div className="h-6 w-6 rounded-full border-[3px] border-fr-ink bg-fr-gold-light" />
          </div>
        </div>
      )}

      {/* Falcons peeking from behind the curtain */}
      {(stage === 'peek' || stage === 'rope' || stage === 'fall') && (
        <div className="pointer-events-none absolute inset-x-0 top-1/3 z-30 flex justify-between px-2" aria-hidden="true">
          <div style={{ animation: 'peek-left 450ms ease-out both' }} className="relative">
            <FalconArt variant="mastermind" pose={stage === 'fall' ? 'shock' : 'peek'} size={120} />
            {stage === 'rope' && (
              <p className="comic-card anim-pop absolute left-24 top-0 w-44 px-3 py-2 text-sm font-bold sm:left-32 sm:w-56">NOT THAT ROPE—</p>
            )}
          </div>
          <div style={{ animation: 'peek-right 450ms ease-out both' }} className="relative">
            <FalconArt variant="chaos" pose={stage === 'peek' ? 'peek' : stage === 'rope' ? 'pull' : 'shock'} size={120} flip />
            {stage === 'peek' && (
              <p className="comic-card anim-pop absolute right-24 top-0 w-44 px-3 py-2 text-sm font-bold sm:right-32 sm:w-56">Which rope opens the curtain?</p>
            )}
            {stage === 'fall' && <p className="comic-card anim-pop absolute right-24 top-0 w-40 px-3 py-2 text-sm font-bold sm:right-32">OOPS. 😬</p>}
          </div>
        </div>
      )}

      {stage === 'reveal' && (
        <button
          type="button"
          onClick={onAdmin}
          className="absolute bottom-2 left-2 z-50 rounded-lg border-2 border-fr-cream/20 px-2 py-1 text-xs font-bold tracking-wider text-fr-cream/50 hover:text-fr-cream"
          aria-label="Admin (password required)"
        >
          🔒 ADMIN
        </button>
      )}

      {stage === 'reveal' && (
        <p className="absolute inset-x-0 bottom-2 z-40 px-24 text-center text-xs text-fr-cream/70">
          Virtual props, fictional comedy. <b className="text-fr-yellow">{DISCLAIMER_EXTRA}</b>
        </p>
      )}

      {/* Top bar: skip / settings */}
      <div className="absolute right-3 top-3 z-40 flex gap-2">
        {stage !== 'reveal' ? (
          <button type="button" className="btn btn-sm btn-gold" onClick={skip}>
            SKIP INTRO ⏭
          </button>
        ) : (
          <button type="button" className="icon-btn" onClick={onSettings} aria-label="Settings">
            <Settings size={22} />
          </button>
        )}
      </div>
    </div>
  );
}
