import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { CUSTOM_ID, getCustomTarget, setCustomTarget } from './config/customTarget';
import { CARNIVAL_CONFIG, getCharacter } from './config/gameConfig';
import { AdminPanel } from './components/AdminPanel';
import { ExitScreen } from './components/ExitScreen';
import { HowToPlay } from './components/HowToPlay';
import { PlayerNameScreen } from './components/PlayerNameScreen';
import { IntroSequence } from './components/IntroSequence';
import { ResultsScreen } from './components/results/ResultsScreen';
import { SettingsPanel } from './components/SettingsPanel';
import { SetupResult, SetupScreen } from './components/setup/SetupScreen';
import { createAssetProvider } from './services/assetProvider';
import { soundEngine } from './services/audio/soundEngine';
import { RoundSession, saveNickname, startRoundSession } from './services/leaderboard';
import { MemeEngine } from './services/memeEngine/memeEngine';
import { setSharerName } from './services/busters';
import { finishPlay, startPlay } from './services/playLog';
import { loadSettings, saveSettings } from './services/settings';
import { readChallengeScore } from './services/share';
import { GameResultSummary, GameSettings, RoundSetup } from './types/game';

type Screen = 'intro' | 'name' | 'setup' | 'play' | 'results' | 'exit';

// Phaser is the heaviest dependency: load it lazily so the intro appears fast,
// and prefetch it while the player is watching the intro / picking a chit.
const loadGameView = () => import('./components/game/GameView');
const GameView = lazy(() => loadGameView().then((m) => ({ default: m.GameView })));

function GameLoading() {
  return (
    <div className="flex h-[100dvh] flex-col items-center justify-center gap-3">
      <span className="anim-wobble text-6xl" aria-hidden="true">🍅</span>
      <p className="font-display text-2xl tracking-wide text-fr-yellow">Setting up the stall…</p>
    </div>
  );
}

export default function App() {
  const provider = useMemo(() => createAssetProvider(), []);
  const memeEngine = useMemo(() => new MemeEngine(CARNIVAL_CONFIG.memeGlobalCooldownMs), []);
  const challengeScore = useMemo(() => readChallengeScore(), []);

  const [screen, setScreen] = useState<Screen>('intro');
  const [settings, setSettings] = useState<GameSettings>(loadSettings);
  const [showHowTo, setShowHowTo] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  // The curtain intro plays once per visit; afterwards the title screen shows instantly.
  const [introSeen, setIntroSeen] = useState(false);
  useEffect(() => {
    if (screen !== 'intro') setIntroSeen(true);
  }, [screen]);
  const playId = useRef<Promise<string | null> | null>(null);
  const [setupChoice, setSetupChoice] = useState<SetupResult | null>(null);
  const [roundKey, setRoundKey] = useState(0);
  const [result, setResult] = useState<GameResultSummary | null>(null);
  const [session, setSession] = useState<RoundSession | null>(null);
  // The current customer's name: kept in memory only and cleared on "Next customer".
  const [playerName, setPlayerName] = useState('');
  useEffect(() => setSharerName(playerName), [playerName]);

  useEffect(() => {
    const t = window.setTimeout(() => void loadGameView(), 1200);
    return () => window.clearTimeout(t);
  }, []);

  // Load meme manifest progressively (built-ins are instant; remote may follow)
  useEffect(() => {
    memeEngine.init(provider).catch(() => {});
  }, [memeEngine, provider]);

  // First user gesture anywhere unlocks audio (autoplay policy)
  useEffect(() => {
    const unlock = () => soundEngine.unlock();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', settings.reducedMotion);
  }, [settings.reducedMotion]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);

  const updateSettings = (s: GameSettings) => {
    setSettings(s);
    saveSettings(s);
  };

  const startRound = (choice: SetupResult) => {
    setSetupChoice(choice);
    setResult(null);
    setSession(null);
    setRoundKey((k) => k + 1);
    setScreen('play');
    startRoundSession(choice.difficulty).then(setSession);
    // Organiser play log (admin panel). Silently skipped without a backend.
    playId.current = startPlay(playerName || 'Guest', getCharacter(choice.characterId).name, choice.difficulty, choice.characterId === CUSTOM_ID ? getCustomTarget() : null);
  };

  const roundSetup: RoundSetup | null = setupChoice
    ? { characterId: setupChoice.characterId, difficulty: setupChoice.difficulty, maskDataUrl: setupChoice.mask?.dataUrl ?? null, settings, playerName }
    : null;

  const exit = () => {
    soundEngine.stopMusic();
    setScreen('exit');
  };

  const nextCustomer = () => {
    setPlayerName('');
    saveNickname('');
    setCustomTarget(null);
    setSetupChoice(null);
    setResult(null);
    setSession(null);
    setScreen('intro');
  };

  return (
    <div className="min-h-full">
      {screen === 'intro' && (
        <IntroSequence
          reducedMotion={settings.reducedMotion}
          challengeScore={challengeScore}
          onStart={() => setScreen(playerName ? 'setup' : 'name')}
          onHowTo={() => setShowHowTo(true)}
          onSettings={() => setShowSettings(true)}
          onAdmin={() => setShowAdmin(true)}
          instant={introSeen}
        />
      )}

      {screen === 'name' && (
        <PlayerNameScreen
          initialName={playerName}
          onBack={() => setScreen('intro')}
          onContinue={(n) => {
            setPlayerName(n);
            setScreen('setup');
          }}
        />
      )}

      {screen === 'setup' && (
        <SetupScreen
          playerName={playerName}
          provider={provider}
          // Remember difficulty only: every visit to setup starts with a fresh chit pick.
          initial={{ difficulty: setupChoice?.difficulty ?? CARNIVAL_CONFIG.defaultDifficulty }}
          reducedMotion={settings.reducedMotion}
          onStart={startRound}
          onBack={() => setScreen('name')}
        />
      )}

      {screen === 'play' && roundSetup && (
        <Suspense fallback={<GameLoading />}>
        <GameView
          key={roundKey}
          setup={roundSetup}
          memeEngine={memeEngine}
          onRoundOver={(s) => {
            playId.current?.then((id) => finishPlay(id, s, getCustomTarget()));
            playId.current = null;
            setResult(s);
            setScreen('results');
          }}
          onRestart={() => setupChoice && startRound(setupChoice)}
          onQuit={exit}
        />
        </Suspense>
      )}

      {screen === 'results' && result && (
        <ResultsScreen
          summary={result}
          challengeScore={challengeScore}
          memeEngine={memeEngine}
          session={session}
          reducedMotion={settings.reducedMotion}
          onPlayAgain={() => setupChoice && startRound(setupChoice)}
          onChangeTarget={() => {
            // Drop the mask from memory; difficulty is remembered via setupChoice
            setSetupChoice((c) => (c ? { ...c, mask: null } : c));
            setScreen('setup');
          }}
          onExit={exit}
          playerName={playerName}
        />
      )}

      {screen === 'exit' && <ExitScreen playerName={playerName} reducedMotion={settings.reducedMotion} onNextCustomer={nextCustomer} />}

      {showAdmin && <AdminPanel onClose={() => setShowAdmin(false)} />}
      {showHowTo && <HowToPlay onClose={() => setShowHowTo(false)} />}
      {showSettings && <SettingsPanel settings={settings} onChange={updateSettings} onClose={() => setShowSettings(false)} />}
    </div>
  );
}
