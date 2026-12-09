import { FormEvent, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { CARNIVAL_CONFIG } from '../config/gameConfig';
import { sanitizeNickname } from '../services/leaderboard';
import { soundEngine } from '../services/audio/soundEngine';
import { FalconArt } from './art/FalconArt';

interface Props {
  initialName: string;
  onContinue: (name: string) => void;
  onBack: () => void;
}

/** Every customer enters their name before playing. Kept on this device only. */
export function PlayerNameScreen({ initialName, onContinue, onBack }: Props) {
  const [name, setName] = useState(initialName);
  const [error, setError] = useState('');
  const { currency, startingBalance, costPerShot } = CARNIVAL_CONFIG.wallet;
  const shots = Math.floor(startingBalance / costPerShot);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const clean = sanitizeNickname(name);
    if (clean.length < 2) {
      setError('Please enter your name (at least 2 letters).');
      return;
    }
    soundEngine.unlock();
    soundEngine.playChitSelect();
    onContinue(clean);
  };

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-xl flex-col px-4 pb-10 pt-4">
      <header className="mb-6 flex items-center gap-3">
        <button type="button" className="icon-btn" onClick={onBack} aria-label="Back to title">
          <ArrowLeft size={22} />
        </button>
        <h1 className="title-3d text-4xl sm:text-5xl">WHO'S PLAYING?</h1>
      </header>

      <form onSubmit={submit} className="comic-card-dark anim-pop p-5 sm:p-7" noValidate>
        <div className="mb-4 flex items-end justify-center gap-3">
          <FalconArt variant="mastermind" pose="point" size={84} />
          <div className="rounded-2xl border-[3px] border-fr-ink bg-fr-cream px-4 py-2 text-center text-fr-ink shadow-[4px_4px_0_#181B20]">
            <p className="font-display text-2xl tracking-wide">
              {currency}
              {startingBalance} WALLET
            </p>
            <p className="text-sm">
              {currency}
              {costPerShot} per shot · {shots} shots
            </p>
          </div>
          <FalconArt variant="chaos" pose="celebrate" size={84} flip />
        </div>

        <label htmlFor="player-name" className="mb-1 block font-display text-2xl tracking-wide text-fr-yellow">
          YOUR REAL NAME
        </label>
        <p className="mb-2 text-sm text-fr-cream/75">For a better experience: the falcons will cheer (and roast) you by name.</p>
        <input
          id="player-name"
          type="text"
          value={name}
          maxLength={18}
          autoComplete="name"
          autoFocus
          onChange={(e) => {
            setName(e.target.value);
            setError('');
          }}
          placeholder="e.g. Priya Sharma"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'name-error' : undefined}
          className="w-full rounded-xl border-[3px] border-fr-ink bg-fr-cream px-3 py-3 text-xl text-fr-ink outline-none focus:ring-4 focus:ring-fr-yellow"
        />
        {error && (
          <p id="name-error" className="mt-2 text-sm font-bold text-fr-coral" role="alert">
            {error}
          </p>
        )}
        <p className="mt-2 text-xs text-fr-cream/55">Stays on this device. It only goes on a leaderboard if you choose to post your score.</p>

        <button type="submit" className="btn btn-primary btn-lg mt-6 w-full">
          🎟️ LET'S GO
        </button>
      </form>
    </div>
  );
}
