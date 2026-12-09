import { useCallback, useEffect, useRef, useState } from 'react';
import type Phaser from 'phaser';
import { CARNIVAL_CONFIG, WEAPON_ORDER } from '../../config/gameConfig';
import { createGame } from '../../game/createGame';
import { GameBus } from '../../game/systems/GameBus';
import { isSoundOn, useSoundPrefs } from '../../hooks/useSoundPrefs';
import { soundEngine } from '../../services/audio/soundEngine';
import { MemeEngine } from '../../services/memeEngine/memeEngine';
import { GameHudState, GameResultSummary, MemeAssetEntry, RoundSetup, WeaponId } from '../../types/game';
import { Hud } from './Hud';
import { MemeOverlay } from './MemeOverlay';
import { TargetSwitcher } from './TargetSwitcher';
import { WeaponTray } from './WeaponTray';

interface Props {
  setup: RoundSetup;
  memeEngine: MemeEngine;
  onRoundOver: (s: GameResultSummary) => void;
  onRestart: () => void;
  onQuit: () => void;
}

const INITIAL_HUD: GameHudState = {
  score: 0,
  throwsRemaining: CARNIVAL_CONFIG.throwsPerRound,
  totalThrows: CARNIVAL_CONFIG.throwsPerRound,
  hits: 0,
  misses: 0,
  accuracy: 0,
  currentCombo: 0,
  bestCombo: 0,
  stressLevel: 100,
  selectedWeapon: 'tomato',
  goldenCharges: 0,
  deadlineMode: false,
  isPaused: false,
  targetName: '',
};

const CAPTION_COLORS = {
  hit: 'bg-fr-yellow text-fr-ink',
  legend: 'bg-gradient-to-r from-fr-gold-light to-fr-gold text-fr-ink',
  miss: 'bg-fr-cream text-fr-ink',
  info: 'bg-fr-teal text-fr-cream',
};

async function waitForFonts(timeoutMs = 1500) {
  if (!document.fonts?.load) return;
  const load = Promise.all([
    document.fonts.load('32px Bangers'),
    document.fonts.load('bold 16px Fredoka'),
    document.fonts.load('bold 12px "Space Grotesk"'),
  ]);
  await Promise.race([load, new Promise((r) => setTimeout(r, timeoutMs))]).catch(() => {});
}

export function GameView({ setup, memeEngine, onRoundOver, onRestart, onQuit }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const busRef = useRef<GameBus | null>(null);
  const roundOverRef = useRef(onRoundOver);
  roundOverRef.current = onRoundOver;

  const [hud, setHud] = useState<GameHudState>(INITIAL_HUD);
  const [loading, setLoading] = useState(true);
  const [caption, setCaption] = useState<{ text: string; tone: keyof typeof CAPTION_COLORS; key: number } | null>(null);
  const [meme, setMeme] = useState<MemeAssetEntry | null>(null);
  const [toast, setToast] = useState<{ label: string; key: number } | null>(null);
  const [userPaused, setUserPaused] = useState(false);
  const [memePaused, setMemePaused] = useState(false);
  const [over, setOver] = useState(false);
  const [choosing, setChoosing] = useState<string | null>(null);
  const [gameOver, setGameOver] = useState<GameResultSummary | null>(null);
  const [deal, setDeal] = useState<{ name: string; line: string; key: number } | null>(null);
  const [prefs, setPrefs] = useSoundPrefs();

  // ------------------------------------------------------------ game lifecycle
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const bus = new GameBus();
    busRef.current = bus;
    let game: Phaser.Game | null = null;
    let cancelled = false;
    const timers: number[] = [];

    bus.toUi.on('ready', () => setLoading(false));
    bus.toUi.on('hud', setHud);
    bus.toUi.on('caption', ({ text, tone }) => {
      setCaption({ text, tone, key: Date.now() });
      timers.push(window.setTimeout(() => setCaption((c) => (c && c.text === text ? null : c)), 1900));
    });
    bus.toUi.on('rareEvent', ({ label }) => {
      setToast({ label, key: Date.now() });
      timers.push(window.setTimeout(() => setToast(null), 2600));
    });
    bus.toUi.on('meme', ({ category, force }) => {
      const picked = memeEngine.pickMeme(category, Date.now(), force);
      if (!picked) return;
      setMeme(picked);
      const fullscreen = picked.presentation === 'fullscreen_flash';
      if (fullscreen) setMemePaused(true);
      // Fullscreen reactions stay under two seconds.
      const duration = fullscreen ? Math.min(picked.durationMs, 1900) : picked.durationMs;
      timers.push(
        window.setTimeout(() => {
          setMeme((m) => (m?.id === picked.id ? null : m));
          if (fullscreen) setMemePaused(false);
        }, duration)
      );
    });
    bus.toUi.on('trendyDeal', ({ name, line }) => {
      const key = Date.now();
      setDeal({ name, line, key });
      timers.push(window.setTimeout(() => setDeal((d) => (d?.key === key ? null : d)), CARNIVAL_CONFIG.trendyQuoteMs));
    });
    bus.toUi.on('chooseTarget', ({ currentId }) => setChoosing(currentId));
    bus.toUi.on('roundOver', (summary) => {
      setOver(true);
      setGameOver(summary);
      soundEngine.stopMusic();
      timers.push(window.setTimeout(() => roundOverRef.current(summary), CARNIVAL_CONFIG.gameOverScreenMs));
    });

    memeEngine.resetCooldowns();
    waitForFonts().then(() => {
      if (cancelled) return;
      game = createGame(host, bus, setup);
    });

    return () => {
      cancelled = true;
      timers.forEach((t) => window.clearTimeout(t));
      game?.destroy(true);
      bus.dispose();
      busRef.current = null;
      soundEngine.stopMusic();
      soundEngine.stopMemeAudio();
    };
    // setup is fixed for the lifetime of a round; GameView is re-keyed for replays
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!loading) soundEngine.startMusic(false);
  }, [loading]);

  // ------------------------------------------------------------ pause sync
  useEffect(() => {
    busRef.current?.toScene.emit('pause', userPaused || memePaused);
  }, [userPaused, memePaused]);

  useEffect(() => {
    const onVis = () => {
      if (document.hidden) setUserPaused(true);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const pickTarget = useCallback((id: string) => {
    setChoosing(null);
    busRef.current?.toScene.emit('switchTarget', id);
  }, []);

  const selectWeapon = useCallback((id: WeaponId) => busRef.current?.toScene.emit('selectWeapon', id), []);

  // ------------------------------------------------------------ keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        e.preventDefault();
        setUserPaused((p) => !p);
        return;
      }
      const n = Number(e.key);
      if (n >= 1 && n <= WEAPON_ORDER.length) selectWeapon(WEAPON_ORDER[n - 1]);
      if (e.key === ' ' || e.key.startsWith('Arrow')) e.preventDefault(); // keep the page from scrolling
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectWeapon]);

  const soundOn = isSoundOn(prefs);
  const toggleSound = () => {
    soundEngine.unlock();
    if (soundOn) setPrefs({ musicEnabled: false, sfxEnabled: false });
    else setPrefs({ musicEnabled: true, sfxEnabled: true, masterVolume: prefs.masterVolume || 0.7 });
  };

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-fr-ink">
      <Hud hud={{ ...hud, isPaused: userPaused }} playerName={setup.playerName} soundOn={soundOn} onToggleSound={toggleSound} onPause={() => setUserPaused((p) => !p)} />

      <div className="relative min-h-0 flex-1">
        <div ref={hostRef} className="game-surface absolute inset-0" aria-label="Bhad-Ass carnival stall. Drag back and release to throw." role="application" />

        {loading && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-fr-ink">
            <span className="anim-wobble text-6xl" aria-hidden="true">
              🍅
            </span>
            <p className="font-display text-2xl tracking-wide text-fr-yellow">Polishing tomatoes…</p>
            <p className="text-sm text-fr-cream/60">Briefing the falcons. Hiding the HR policy.</p>
          </div>
        )}

        {hud.deadlineMode && !over && (
          <div
            className="pointer-events-none absolute inset-0 z-10"
            style={{ boxShadow: 'inset 0 0 90px 20px rgba(240,93,94,0.55)', animation: setup.settings.reducedMotion ? undefined : 'vignette-pulse 1.6s ease-in-out infinite' }}
            aria-hidden="true"
          />
        )}

        {caption && (
          <div
            key={caption.key}
            className={`pointer-events-none absolute left-1/2 top-3 z-30 max-w-[92%] whitespace-nowrap rounded-xl border-[3px] border-fr-ink px-4 py-1.5 font-display text-lg tracking-wide shadow-[4px_4px_0_#181B20] sm:text-2xl ${CAPTION_COLORS[caption.tone]}`}
            style={{ animation: 'caption-pop 1.9s ease-out both' }}
            role="status"
            aria-live="polite"
          >
            {caption.text}
          </div>
        )}

        {toast && (
          <div
            key={toast.key}
            className="pointer-events-none absolute left-1/2 top-14 z-30 flex max-w-[92%] items-center gap-2 rounded-2xl border-[3px] border-fr-ink bg-fr-cream px-3 py-2 text-sm font-bold text-fr-ink shadow-[4px_4px_0_#181B20]"
            style={{ animation: 'slide-down 260ms ease-out both' }}
            role="status"
          >
            <span aria-hidden="true">🔔</span> {toast.label}
          </div>
        )}

        {deal && (
          <div
            key={deal.key}
            className="pointer-events-none absolute inset-x-0 bottom-4 z-[45] flex justify-center px-3"
            style={{ animation: setup.settings.reducedMotion ? undefined : `deal-pop ${CARNIVAL_CONFIG.trendyQuoteMs}ms ease-out both` }}
            role="status"
            aria-live="assertive"
          >
            <div className="max-w-3xl rounded-3xl border-[5px] border-fr-ink bg-fr-cream px-6 py-4 text-center text-fr-ink shadow-[8px_8px_0_#181B20]">
              <p className="font-display text-2xl tracking-wide text-fr-coral-dark sm:text-3xl">🔥 {deal.name.toUpperCase()} SAYS</p>
              <p className="font-display text-4xl leading-tight tracking-wide sm:text-6xl">"{deal.line}"</p>
            </div>
          </div>
        )}

        {choosing && !over && <TargetSwitcher key={choosing + hud.throwsRemaining} currentId={choosing} paused={userPaused} onPick={pickTarget} />}

        {meme && <MemeOverlay meme={meme} memeAudio={prefs.memeAudioEnabled} onMediaError={(u) => memeEngine.markBroken(u)} />}

        {gameOver && (
          <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-fr-ink/90 p-4 text-center" role="alert">
            <h1
              className="anim-stamp font-display text-[22vw] leading-none tracking-wide text-fr-coral sm:text-[16vw]"
              style={{ textShadow: '6px 6px 0 #181B20, 12px 12px 0 #FFD166' }}
            >
              GAME OVER
            </h1>
            <p className="mt-4 font-display text-3xl tracking-wide text-fr-cream sm:text-5xl">
              {gameOver.hits === 0
                ? `${setup.playerName ? setup.playerName + ', ' : ''}zero hits! Wallet khaali. 😂`
                : `${gameOver.hits}/${gameOver.totalThrows} hits · ${gameOver.score.toLocaleString('en-IN')} points`}
            </p>
          </div>
        )}

        {userPaused && !over && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-fr-ink/75 p-4 backdrop-blur-sm">
            <div className="comic-card anim-pop w-full max-w-sm p-6 text-center" role="dialog" aria-modal="true" aria-label="Paused">
              <p className="font-display text-5xl tracking-wide text-fr-coral-dark">PAUSED</p>
              <p className="mb-5 text-fr-ink/70">Even stress busters need a chai break.</p>
              <div className="flex flex-col gap-3">
                <button type="button" className="btn btn-primary" onClick={() => setUserPaused(false)} autoFocus>
                  RESUME
                </button>
                <button type="button" className="btn btn-gold" onClick={onRestart}>
                  RESTART ROUND
                </button>
                <button type="button" className="btn btn-teal" onClick={onQuit}>
                  EXIT
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <WeaponTray
        selected={hud.selectedWeapon}
        goldenCharges={hud.goldenCharges}
        onSelect={selectWeapon}
        showThrowButton={setup.settings.aimMode === 'click'}
        onThrow={() => busRef.current?.toScene.emit('keyboardThrow')}
        disabled={loading || over || userPaused || choosing !== null}
      />
    </div>
  );
}
