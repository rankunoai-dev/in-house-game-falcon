import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { CARNIVAL_CONFIG } from '../../config/gameConfig';
import { GameHudState } from '../../types/game';

interface Props {
  hud: GameHudState;
  playerName: string;
  soundOn: boolean;
  onToggleSound: () => void;
  onPause: () => void;
}

function stressFace(level: number) {
  if (level > 75) return '😫';
  if (level > 50) return '😤';
  if (level > 25) return '😅';
  if (level > 0) return '🙂';
  return '😎';
}

export function Hud({ hud, playerName, soundOn, onToggleSound, onPause }: Props) {
  const throwsUsed = hud.totalThrows - hud.throwsRemaining;
  const { currency, costPerShot } = CARNIVAL_CONFIG.wallet;
  const balance = hud.throwsRemaining * costPerShot;
  return (
    <div className="flex flex-wrap items-center gap-2 border-b-[3px] border-fr-ink bg-gradient-to-b from-fr-teal to-fr-teal-deep px-2 py-1.5 sm:gap-3 sm:px-4 sm:py-2">
      {/* Score */}
      <div className="flex min-w-[88px] flex-col leading-none" aria-live="polite">
        <span className="font-grotesk text-[10px] font-bold tracking-[0.2em] text-fr-gold">SCORE</span>
        <span key={hud.score} className="anim-pop font-display text-3xl tracking-wide text-fr-yellow sm:text-4xl">
          {hud.score.toLocaleString('en-IN')}
        </span>
      </div>

      {/* Wallet: one coin per shot */}
      <div className="flex flex-col leading-none" aria-label={`Wallet ${currency}${balance}, ${hud.throwsRemaining} of ${hud.totalThrows} shots left`}>
        <span className="font-grotesk text-[10px] font-bold tracking-[0.2em] text-fr-gold">
          {playerName ? `${playerName.toUpperCase()}'S ` : ''}WALLET
        </span>
        <span key={balance} className={`anim-pop font-display text-2xl leading-none ${hud.deadlineMode ? 'text-fr-coral' : 'text-fr-cream'}`}>
          {currency}
          {balance}
          <span className="ml-1 text-xs text-fr-cream/60">
            {hud.throwsRemaining}/{hud.totalThrows} shots
          </span>
        </span>
        <div className="mt-0.5 flex gap-0.5" aria-hidden="true">
          {Array.from({ length: hud.totalThrows }, (_, i) => (
            <span
              key={i}
              className={`h-3 w-3 rounded-full border-2 border-fr-ink ${i < throwsUsed ? 'bg-fr-ink/50' : hud.deadlineMode ? 'bg-fr-coral' : 'bg-fr-gold'}`}
            />
          ))}
        </div>
      </div>

      {hud.targetName && (
        <div className="flex flex-col leading-none">
          <span className="font-grotesk text-[10px] font-bold tracking-[0.2em] text-fr-gold">TARGET</span>
          <span className="max-w-[9rem] truncate font-display text-2xl text-fr-yellow">🎯 {hud.targetName}</span>
        </div>
      )}

      <div className="hidden flex-col leading-none sm:flex">
        <span className="font-grotesk text-[10px] font-bold tracking-[0.2em] text-fr-gold">ACCURACY</span>
        <span className="font-display text-2xl text-fr-cream">{hud.accuracy}%</span>
      </div>
      <div className="flex flex-col leading-none">
        <span className="font-grotesk text-[10px] font-bold tracking-[0.2em] text-fr-gold">COMBO</span>
        <span className="font-display text-2xl text-fr-cream">
          {hud.currentCombo}× <span className="text-sm text-fr-cream/60">BEST {hud.bestCombo}</span>
        </span>
      </div>

      {/* Stress meter */}
      <div className="order-last flex w-full items-center gap-2 sm:order-none sm:w-auto sm:min-w-[200px] sm:flex-1">
        <span className="text-xl" aria-hidden="true">
          {stressFace(hud.stressLevel)}
        </span>
        <div className="flex-1">
          <div className="flex justify-between font-grotesk text-[10px] font-bold tracking-[0.2em] text-fr-gold">
            <span>OFFICE STRESS</span>
            <span>{hud.stressLevel}%</span>
          </div>
          <div
            className="mt-0.5 h-3.5 overflow-hidden rounded-full border-2 border-fr-ink bg-fr-ink"
            role="meter"
            aria-label="Office stress (fictional)"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={hud.stressLevel}
          >
            <div
              className="h-full rounded-full transition-[width] duration-500"
              style={{
                width: `${hud.stressLevel}%`,
                background: 'repeating-linear-gradient(135deg, #F05D5E 0 10px, #C7414A 10px 20px)',
              }}
            />
          </div>
        </div>
      </div>

      <div className="ml-auto flex gap-1.5">
        <button type="button" className="icon-btn" onClick={onToggleSound} aria-label={soundOn ? 'Mute sound' : 'Unmute sound'} aria-pressed={!soundOn}>
          {soundOn ? <Volume2 size={20} /> : <VolumeX size={20} />}
        </button>
        <button type="button" className="icon-btn" onClick={onPause} aria-label={hud.isPaused ? 'Resume' : 'Pause'}>
          {hud.isPaused ? <Play size={20} /> : <Pause size={20} />}
        </button>
      </div>
    </div>
  );
}
