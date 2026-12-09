import { useEffect } from 'react';
import { EXIT_DISCLAIMER, EXIT_SCREEN } from '../config/trendyDeals';
import { soundEngine } from '../services/audio/soundEngine';
import { FalconArt } from './art/FalconArt';
import { Confetti } from './ui/Confetti';

interface Props {
  playerName: string;
  reducedMotion: boolean;
  onNextCustomer: () => void;
}

/** Shown to every customer after they press EXIT. */
export function ExitScreen({ playerName, reducedMotion, onNextCustomer }: Props) {
  useEffect(() => {
    soundEngine.stopMusic();
    soundEngine.playFalconCelebrate();
  }, []);

  return (
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden px-4 py-10 text-center">
      <Confetti active={!reducedMotion} />
      {playerName && <p className="font-grotesk text-sm font-bold tracking-[0.3em] text-fr-gold">THANK YOU, {playerName.toUpperCase()}!</p>}

      <h1
        className="anim-pop mt-4 max-w-4xl font-display text-5xl leading-[1.05] tracking-wide text-fr-yellow sm:text-7xl"
        style={{ textShadow: '4px 4px 0 #181B20, 8px 8px 0 #F05D5E' }}
      >
        {EXIT_SCREEN.headline}
      </h1>

      <div className="mt-10 flex items-end gap-6">
        <FalconArt variant="mastermind" pose="celebrate" size={110} className={reducedMotion ? '' : 'anim-float'} />
        <FalconArt variant="chaos" pose="celebrate" size={110} flip className={reducedMotion ? '' : 'anim-float'} />
      </div>

      <button type="button" className="btn btn-primary btn-lg mt-12" onClick={onNextCustomer} autoFocus>
        🎟️ NEXT CUSTOMER
      </button>

      <p className="absolute inset-x-0 bottom-3 px-4 text-center text-sm text-fr-cream/75">
        <span className="font-bold tracking-[0.2em] text-fr-gold">DISCLAIMER:</span> {EXIT_DISCLAIMER}
      </p>
    </div>
  );
}
