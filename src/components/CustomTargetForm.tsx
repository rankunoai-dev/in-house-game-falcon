import { FormEvent, useState } from 'react';
import {
  CUSTOM_LINES_MAX,
  CUSTOM_NAME_MAX,
  CUSTOM_WORDS_MAX,
  buildCustomTarget,
  getCustomTarget,
  setCustomTarget,
} from '../config/customTarget';
import { shareBuster } from '../services/busters';

interface Props {
  onCreated: () => void;
  onCancel: () => void;
}

/** "Stress Buster": type any name and the anger words that pop up when they get hit. */
export function CustomTargetForm({ onCreated, onCancel }: Props) {
  const existing = getCustomTarget();
  const [name, setName] = useState(existing?.name ?? '');
  const [lines, setLines] = useState<string[]>(() => {
    const l = existing?.lines ?? [];
    return Array.from({ length: CUSTOM_LINES_MAX }, (_, i) => l[i] ?? '');
  });
  const [error, setError] = useState('');
  const [share, setShare] = useState(true);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = buildCustomTarget(name, lines);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    setCustomTarget(r.target);
    // Shared in the background: the game starts at once even without a backend.
    if (share) void shareBuster(r.target);
    onCreated();
  };

  const input = 'w-full rounded-xl border-[3px] border-fr-ink bg-white px-3 py-2 text-lg text-fr-ink outline-none focus:ring-4 focus:ring-fr-yellow';

  return (
    <form onSubmit={submit} className="rounded-2xl border-[3px] border-fr-ink bg-fr-coral/20 p-3 sm:p-4" aria-labelledby="custom-title">
      <h3 id="custom-title" className="font-display text-2xl tracking-wide text-fr-yellow">
        ✍️ STRESS BUSTER · MAKE YOUR OWN TARGET
      </h3>
      <p className="mb-3 text-sm text-fr-cream/80">Type a name and your anger words. They pop up every time you land a hit. Keep it office-safe!</p>

      <label htmlFor="custom-name" className="mb-1 block font-display text-lg tracking-wide text-fr-cream">
        NAME
      </label>
      <input
        id="custom-name"
        className={input}
        value={name}
        maxLength={CUSTOM_NAME_MAX}
        autoFocus
        autoComplete="off"
        placeholder="e.g. Monday Morning"
        onChange={(e) => {
          setName(e.target.value);
          setError('');
        }}
      />

      <p className="mb-1 mt-3 font-display text-lg tracking-wide text-fr-cream">ANGER WORDS (up to {CUSTOM_LINES_MAX})</p>
      <div className="grid gap-2">
        {lines.map((l, i) => (
          <input
            key={i}
            className={input}
            value={l}
            maxLength={CUSTOM_WORDS_MAX}
            autoComplete="off"
            aria-label={`Anger words, line ${i + 1}`}
            placeholder={['Deadline kal thi, aaj yaad aaya?', 'Ek aur meeting? Seriously?', 'Reply all mat karo!'][i]}
            onChange={(e) => {
              setLines((ls) => ls.map((x, j) => (j === i ? e.target.value : x)));
              setError('');
            }}
          />
        ))}
      </div>

      <label className="mt-3 flex cursor-pointer items-start gap-2 text-sm text-fr-cream">
        <input type="checkbox" className="mt-0.5 h-5 w-5 accent-fr-yellow" checked={share} onChange={(e) => setShare(e.target.checked)} />
        <span>
          <b className="font-display text-base tracking-wide text-fr-yellow">ADD TO THE TRENDY LIST FOR EVERYONE</b>
          <br />
          Others can pick this target too and will see your anger words (not your name).
        </span>
      </label>

      {error && (
        <p className="mt-2 font-bold text-fr-yellow" role="alert">
          {error}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="submit" className="btn btn-primary btn-sm">
          😤 START RELEASING STRESS
        </button>
        <button type="button" className="btn btn-sm btn-teal" onClick={onCancel}>
          CANCEL
        </button>
      </div>
    </form>
  );
}
