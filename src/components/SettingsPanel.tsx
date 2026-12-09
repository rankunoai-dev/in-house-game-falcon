import { ReactNode } from 'react';
import { useSoundPrefs } from '../hooks/useSoundPrefs';
import { GameSettings } from '../types/game';
import { Modal } from './ui/Modal';

interface Props {
  settings: GameSettings;
  onChange: (s: GameSettings) => void;
  onClose: () => void;
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl px-1 py-2.5">
      <span>
        <span className="block font-semibold">{label}</span>
        {hint && <span className="block text-sm text-fr-ink/65">{hint}</span>}
      </span>
      <span className="relative inline-flex shrink-0 items-center">
        <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-8 w-14 rounded-full border-[3px] border-fr-ink bg-fr-ink/15 transition peer-checked:bg-fr-coral peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-fr-teal" />
        <span className="absolute left-1.5 h-5 w-5 rounded-full border-2 border-fr-ink bg-fr-cream transition peer-checked:translate-x-6" />
        <span className="ml-2 w-7 text-xs font-bold">{checked ? 'ON' : 'OFF'}</span>
      </span>
    </label>
  );
}

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <fieldset className="py-2">
      <legend className="mb-2 font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={`rounded-xl border-[3px] border-fr-ink px-3 py-1.5 font-display text-lg tracking-wide transition ${
              value === o.value ? 'bg-fr-ink text-fr-yellow' : 'bg-white/70 text-fr-ink hover:bg-white'
            }`}
          >
            {value === o.value ? '✓ ' : ''}
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t-2 border-dashed border-fr-ink/20 pt-3 first:border-t-0 first:pt-0">
      <h3 className="mb-1 font-display text-xl tracking-wide text-fr-teal">{title}</h3>
      {children}
    </section>
  );
}

export function SettingsPanel({ settings, onChange, onClose }: Props) {
  const [prefs, setPrefs] = useSoundPrefs();
  const set = (patch: Partial<GameSettings>) => onChange({ ...settings, ...patch });

  return (
    <Modal title="SETTINGS" onClose={onClose}>
      <div className="space-y-4">
        <Section title="SOUND">
          <label className="block py-2">
            <span className="mb-1 flex justify-between font-semibold">
              Master volume <span>{Math.round(prefs.masterVolume * 100)}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={prefs.masterVolume}
              onChange={(e) => setPrefs({ masterVolume: Number(e.target.value) })}
              className="w-full"
              aria-label="Master volume"
            />
          </label>
          <Toggle label="Music" checked={prefs.musicEnabled} onChange={(v) => setPrefs({ musicEnabled: v })} />
          <Toggle label="Sound effects" checked={prefs.sfxEnabled} onChange={(v) => setPrefs({ sfxEnabled: v })} />
          <Toggle label="Meme audio" hint="Audio inside meme reactions" checked={prefs.memeAudioEnabled} onChange={(v) => setPrefs({ memeAudioEnabled: v })} />
        </Section>

        <Section title="CONTROLS">
          <Segmented
            label="Aiming"
            value={settings.aimMode}
            onChange={(v) => set({ aimMode: v })}
            options={[
              { value: 'drag', label: 'Drag & release' },
              { value: 'click', label: 'Click to aim' },
            ]}
          />
          <p className="text-sm text-fr-ink/65">Keyboard works in both: arrow keys move the aim, Space throws, 1–9 pick a prop, P pauses.</p>
        </Section>

        <Section title="COMFORT & PERFORMANCE">
          <Toggle label="Reduced motion" hint="Fewer shakes, bounces and confetti" checked={settings.reducedMotion} onChange={(v) => set({ reducedMotion: v })} />
          <Segmented
            label="Graphics quality"
            value={settings.quality}
            onChange={(v) => set({ quality: v })}
            options={[
              { value: 'high', label: 'High' },
              { value: 'lite', label: 'Lite (older devices)' },
            ]}
          />
        </Section>

        <Section title="LANGUAGE">
          <Segmented
            label="Falcon commentary"
            value={settings.language}
            onChange={(v) => set({ language: v })}
            options={[
              { value: 'hinglish', label: 'Hinglish' },
              { value: 'english', label: 'English' },
              { value: 'hindi', label: 'हिंदी' },
            ]}
          />
        </Section>
        <p className="text-xs text-fr-ink/55">Changes apply from your next round. Saved on this device only.</p>
      </div>
    </Modal>
  );
}
