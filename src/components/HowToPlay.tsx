import { CARNIVAL_CONFIG, WEAPONS, WEAPON_ORDER } from '../config/gameConfig';
import { DISCLAIMER_EXTRA } from '../config/trendyDeals';
import { Modal } from './ui/Modal';

export function HowToPlay({ onClose }: { onClose: () => void }) {
  const sc = CARNIVAL_CONFIG.scoring;
  const w = CARNIVAL_CONFIG.wallet;
  return (
    <Modal title="HOW TO PLAY" onClose={onClose} wide>
      <ol className="space-y-3">
        {[
          ['💰', 'Your wallet', `Every customer gets ${w.currency}${w.startingBalance}. Each shot costs ${w.currency}${w.costPerShot}, so you get ${CARNIVAL_CONFIG.throwsPerRound} shots. Zero hits in all of them = GAME OVER.`],
          ['🎟️', 'Pick a chit', 'Shake the bowl and pick a chit, or choose anyone from the list. One free reshuffle.'],
          ['🍅', 'Choose your prop', 'Tomato, egg, cow dung, mud, paper ball, soft ball, colour bomb or sticky notes. Each flies differently.'],
          ['👇', 'Drag back & release', 'Pull away from the stall like a slingshot. Longer pull = higher throw. Angle = direction.'],
          ['🎯', 'Hit the moving target', 'The target never stops walking. Aim a little ahead of them.'],
          ['🔥', 'Trendy Deals', "Every hit unlocks that person's famous line. After each hit, pick who is next (or keep the same one)."],
          ['🌟', 'Combo for gold', `Every ${WEAPONS.golden_tomato.unlockCombo}-hit combo earns a Golden Tomato: double points, one throw.`],
        ].map(([icon, title, body], i) => (
          <li key={title} className="flex gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-[3px] border-fr-ink bg-fr-yellow text-xl" aria-hidden="true">
              {icon}
            </span>
            <span>
              <span className="font-display text-xl tracking-wide">
                {i + 1}. {title}
              </span>
              <span className="block text-fr-ink/75">{body}</span>
            </span>
          </li>
        ))}
      </ol>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border-[3px] border-fr-ink bg-white/60 p-4">
          <h3 className="font-display text-xl tracking-wide text-fr-teal">SCORING ({CARNIVAL_CONFIG.throwsPerRound} THROWS)</h3>
          <ul className="mt-1 space-y-0.5 text-sm">
            <li>Body hit: <b>{sc.bodyHit}</b></li>
            <li>Head or chest bullseye: <b>{sc.centerHit}</b></li>
            <li>Precision bonus (dead centre): <b>+{sc.precisionBonus}</b></li>
            <li>3-hit combo: <b>+{sc.combo3Bonus}</b> · 5-hit combo: <b>+{sc.combo5Bonus}</b></li>
            <li>Miss: <b>{sc.miss}</b> (the booth counter blocks low throws!)</li>
          </ul>
        </div>
        <div className="rounded-2xl border-[3px] border-fr-ink bg-white/60 p-4">
          <h3 className="font-display text-xl tracking-wide text-fr-teal">CONTROLS</h3>
          <ul className="mt-1 space-y-0.5 text-sm">
            <li>📱 Touch: drag anywhere, release to throw</li>
            <li>🖱️ Mouse: click-drag, release to throw</li>
            <li>♿ Click-to-aim mode in Settings</li>
            <li>⌨️ Arrows aim · Space throws · 1–9 props · P pause</li>
          </ul>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {WEAPON_ORDER.map((id) => (
          <span key={id} className="rounded-full border-2 border-fr-ink bg-fr-cream px-3 py-1 text-sm">
            {WEAPONS[id].emoji} {WEAPONS[id].name}
          </span>
        ))}
      </div>

      <p className="mt-4 text-xs text-fr-ink/60">
        All props are virtual and harmless. Characters are fictional comedy roles. The office stress meter is pure entertainment, not a
        measurement of anything real.
      </p>
      <p className="mt-1 text-sm font-bold text-fr-coral-dark">{DISCLAIMER_EXTRA}</p>
    </Modal>
  );
}
