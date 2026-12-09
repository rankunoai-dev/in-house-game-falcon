import { useEffect, useState } from 'react';
import { soundEngine } from '../services/audio/soundEngine';
import { SoundPreferences } from '../types/game';

export function useSoundPrefs(): [SoundPreferences, (patch: Partial<SoundPreferences>) => void] {
  const [prefs, setPrefs] = useState<SoundPreferences>(() => soundEngine.getPrefs());
  useEffect(() => soundEngine.subscribe(setPrefs), []);
  return [prefs, (patch) => soundEngine.updatePrefs(patch)];
}

/** "Sound on" means music or effects are audible. */
export function isSoundOn(p: SoundPreferences) {
  return p.masterVolume > 0 && (p.musicEnabled || p.sfxEnabled);
}
