import { SoundPreferences } from '../../types/game';

/**
 * All game audio is synthesised with the Web Audio API: original, licence-free,
 * and nothing to download. Meme clips (if supplied via the manifest) play through
 * an <audio> element and respect the meme-audio toggle.
 *
 * No AudioContext is created until `unlock()` runs inside a user gesture, which
 * satisfies browser autoplay rules.
 */
const STORAGE_KEY = 'falconrise_bhadass_sound_prefs';

export const DEFAULT_SOUND_PREFS: SoundPreferences = {
  masterVolume: 0.7,
  musicEnabled: true,
  sfxEnabled: true,
  memeAudioEnabled: true,
};

type Listener = (p: SoundPreferences) => void;

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private prefs: SoundPreferences = { ...DEFAULT_SOUND_PREFS };
  private musicTimer: number | null = null;
  private musicWanted = false;
  private musicFast = false;
  private stepIndex = 0;
  private listeners = new Set<Listener>();
  private memeAudio: HTMLAudioElement | null = null;
  private samples = new Map<string, AudioBuffer>();
  private loading = new Set<string>();
  private pendingPreload: (string | undefined)[] = [];

  constructor() {
    this.loadPrefs();
  }

  private loadPrefs() {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
      if (raw) this.prefs = { ...DEFAULT_SOUND_PREFS, ...JSON.parse(raw) };
    } catch {
      this.prefs = { ...DEFAULT_SOUND_PREFS };
    }
  }

  private savePrefs() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.prefs));
    } catch {
      /* storage may be blocked; preferences just won't persist */
    }
  }

  getPrefs(): SoundPreferences {
    return { ...this.prefs };
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  updatePrefs(patch: Partial<SoundPreferences>) {
    this.prefs = { ...this.prefs, ...patch };
    this.savePrefs();
    if (this.master && this.ctx) this.master.gain.setValueAtTime(this.prefs.masterVolume, this.ctx.currentTime);
    if (!this.prefs.musicEnabled) this.haltMusicTimer();
    else if (this.musicWanted && this.musicTimer === null) this.startMusic(this.musicFast);
    if (!this.prefs.memeAudioEnabled) this.stopMemeAudio();
    if (this.memeAudio) this.memeAudio.volume = this.prefs.masterVolume;
    this.listeners.forEach((l) => l(this.getPrefs()));
  }

  /** Call from a user gesture (tap/click/key). Safe to call repeatedly. */
  unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.prefs.masterVolume;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    if (this.pendingPreload.length) {
      const urls = this.pendingPreload;
      this.pendingPreload = [];
      this.preloadSamples(urls);
    }
  }

  /** Remember recordings to load as soon as audio is unlocked by a gesture. */
  queuePreload(urls: (string | undefined)[]) {
    if (this.ctx) this.preloadSamples(urls);
    else this.pendingPreload.push(...urls);
  }

  private ready(kind: 'sfx' | 'music'): AudioContext | null {
    if (!this.ctx || !this.master || this.ctx.state !== 'running') return null;
    if (kind === 'sfx' && !this.prefs.sfxEnabled) return null;
    if (kind === 'music' && !this.prefs.musicEnabled) return null;
    if (this.prefs.masterVolume <= 0) return null;
    return this.ctx;
  }

  private tone(freq: number, duration: number, type: OscillatorType = 'sine', volume = 0.25, slideTo?: number, delay = 0, kind: 'sfx' | 'music' = 'sfx') {
    const ctx = this.ready(kind);
    if (!ctx || !this.master) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private noise(duration: number, volume = 0.2, filterFreq = 1200, filterType: BiquadFilterType = 'bandpass', delay = 0) {
    const ctx = this.ready('sfx');
    if (!ctx || !this.master) return;
    const size = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    const now = ctx.currentTime + delay;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now);
  }

  // ---- SFX ------------------------------------------------------------------
  playClick() {
    this.tone(640, 0.06, 'triangle', 0.18, 920);
  }
  playBoing() {
    this.tone(180, 0.25, 'sine', 0.25, 520);
    this.tone(520, 0.2, 'sine', 0.12, 260, 0.12);
  }
  playCurtainOpen() {
    this.noise(0.6, 0.18, 500, 'lowpass');
    this.tone(260, 0.18, 'triangle', 0.2, 520, 0.05);
    this.tone(520, 0.25, 'triangle', 0.22, 780, 0.2);
  }
  playCurtainFall() {
    this.tone(700, 0.5, 'sawtooth', 0.08, 90);
    this.noise(0.35, 0.28, 300, 'lowpass', 0.45);
    this.tone(70, 0.3, 'sine', 0.35, 40, 0.45);
  }
  playChitShake() {
    for (let i = 0; i < 5; i++) this.noise(0.05, 0.12, 3000 + i * 300, 'highpass', i * 0.07);
  }
  playChitSelect() {
    this.tone(440, 0.09, 'sine', 0.2, 660);
    this.tone(660, 0.12, 'triangle', 0.22, 880, 0.09);
    this.tone(880, 0.22, 'sine', 0.24, 1175, 0.18);
  }
  playDrumroll() {
    for (let i = 0; i < 14; i++) this.noise(0.04, 0.1 + i * 0.006, 220, 'lowpass', i * 0.05);
    this.tone(196, 0.12, 'square', 0.12, undefined, 0.72);
    this.tone(294, 0.3, 'square', 0.12, undefined, 0.8);
  }
  playThrowWhoosh() {
    this.noise(0.2, 0.18, 900, 'bandpass');
    this.tone(420, 0.18, 'sine', 0.12, 160);
  }
  playTomatoSplat() {
    this.noise(0.18, 0.3, 450, 'lowpass');
    this.tone(190, 0.15, 'sawtooth', 0.18, 65);
  }
  playEggCrack() {
    this.noise(0.09, 0.28, 2800, 'highpass');
    this.tone(320, 0.12, 'square', 0.12, 110, 0.04);
  }
  playPaperBounce() {
    this.tone(280, 0.1, 'sine', 0.22, 520);
    this.tone(360, 0.08, 'sine', 0.14, 480, 0.1);
  }
  playColourExplosion() {
    this.noise(0.32, 0.25, 1600, 'bandpass');
    this.tone(330, 0.15, 'triangle', 0.18, 660);
    this.tone(523, 0.2, 'sine', 0.18, 1046, 0.08);
  }
  /** Tomato on target: a wet "PACHHH... pachh" double splat. */
  playPachh() {
    this.splatOnce(0, 1);
    this.splatOnce(0.26, 0.6);
  }

  /**
   * One juicy splat: a sharp slap, a burst of wet noise whose filter sweeps
   * down (the "chhh"), a low thud for body, and a few droplets landing.
   */
  private splatOnce(delay: number, size: number) {
    this.noise(0.012, 0.6 * size, 3500, 'highpass', delay);
    this.wetNoise(0.28 * size + 0.06, 0.55 * size, 4200, 380, delay + 0.004, 0.9);
    this.tone(110, 0.12, 'sine', 0.35 * size, 45, delay);
    for (let i = 0; i < 4; i++) {
      this.wetNoise(0.03, 0.12 * size, 2600 + Math.random() * 1800, 1200, delay + 0.07 + Math.random() * 0.22, 6);
    }
  }

  /** Noise through a filter that sweeps from f0 down to f1: sounds wet and squishy. */
  private wetNoise(duration: number, volume: number, f0: number, f1: number, delay: number, q: number) {
    const ctx = this.ready('sfx');
    if (!ctx || !this.master) return;
    const size = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    const now = ctx.currentTime + delay;
    filter.frequency.setValueAtTime(f0, now);
    filter.frequency.exponentialRampToValueAtTime(f1, now + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now);
  }

  /** Synthesised fallback hen ("buk-buk-bukaaak"); the real recording is used when it loads. */
  playHenCluck() {
    const clucks: [number, number, number][] = [
      [0.16, 620, 0.06],
      [0.28, 660, 0.06],
      [0.4, 640, 0.06],
      [0.54, 760, 0.26],
    ];
    for (const [delay, f, dur] of clucks) {
      this.formant(f, dur, delay, [1000, 2400], 'square', 0.4, dur > 0.1 ? f * 1.35 : f * 0.8);
    }
  }

  /** Cow dung on target: squelch, then a low "mooooo". */
  playCowMoo() {
    this.noise(0.2, 0.38, 300, 'lowpass');
    this.tone(120, 0.14, 'sawtooth', 0.14, 60);
    this.formant(150, 1.0, 0.2, [550, 900], 'sawtooth', 0.55, 112, 0.18);
  }

  /**
   * Cow dung on target: a cartoon fart. A low buzzy tone whose pitch and volume
   * flutter quickly (the "brrrt"), sliding down, through a muffling filter.
   */
  playFart(delay = 0) {
    const ctx = this.ready('sfx');
    if (!ctx || !this.master) return;
    const now = ctx.currentTime + delay;
    const dur = 0.75;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(105, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + dur);
    // pitch flutter
    const flutter = ctx.createOscillator();
    flutter.type = 'square';
    flutter.frequency.setValueAtTime(32, now);
    flutter.frequency.linearRampToValueAtTime(18, now + dur);
    const flutterDepth = ctx.createGain();
    flutterDepth.gain.value = 22;
    flutter.connect(flutterDepth);
    flutterDepth.connect(osc.frequency);
    // volume flutter
    const trem = ctx.createOscillator();
    trem.frequency.setValueAtTime(27, now);
    const tremDepth = ctx.createGain();
    tremDepth.gain.value = 0.35;
    const amp = ctx.createGain();
    amp.gain.value = 0.65;
    trem.connect(tremDepth);
    tremDepth.connect(amp.gain);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, now);
    lp.frequency.exponentialRampToValueAtTime(380, now + dur);
    lp.Q.value = 3;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.7, now + 0.03);
    env.gain.setValueAtTime(0.7, now + dur * 0.6);
    env.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(amp);
    amp.connect(lp);
    lp.connect(env);
    env.connect(this.master);
    [osc, flutter, trem].forEach((o) => {
      o.start(now);
      o.stop(now + dur + 0.05);
    });
    this.noise(dur * 0.8, 0.08, 300, 'lowpass', delay);
  }

  /** Coin drop when a shot is paid for. */
  playCoin() {
    this.tone(1320, 0.07, 'square', 0.07);
    this.tone(1980, 0.16, 'square', 0.06, undefined, 0.06);
  }

  /** Sad trombone for a round with zero hits. */
  playGameOver() {
    [392, 370, 349, 294].forEach((f, i) => this.tone(f, i === 3 ? 0.8 : 0.32, 'sawtooth', 0.11, i === 3 ? 262 : undefined, i * 0.34));
  }

  /**
   * Play a real recording (public/sounds) through Web Audio, so it starts
   * instantly and follows the master volume. Falls back to the synthesised
   * sound if the file is missing, still loading, or cannot be decoded.
   */
  playSample(url: string | undefined, fallback: () => void, delay = 0) {
    if (!url) return fallback();
    const ctx = this.ready('sfx');
    if (!ctx || !this.master) return;
    const buf = this.samples.get(url);
    if (!buf) {
      this.loadSample(url);
      return fallback();
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.master);
    src.start(ctx.currentTime + delay);
  }

  /** Fetch and decode recordings ahead of time (call after unlock). */
  preloadSamples(urls: (string | undefined)[]) {
    urls.forEach((u) => u && this.loadSample(u));
  }

  private loadSample(url: string) {
    if (!this.ctx || this.samples.has(url) || this.loading.has(url)) return;
    const ctx = this.ctx;
    this.loading.add(url);
    fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((ab) => ctx.decodeAudioData(ab))
      .then((buf) => this.samples.set(url, buf))
      .catch(() => {
        /* keep using the synthesised fallback */
      })
      .finally(() => this.loading.delete(url));
  }

  /** Oscillator through two band-pass "vowel" filters: cheap animal voices. */
  private formant(freq: number, duration: number, delay: number, formants: number[], type: OscillatorType, volume: number, slideTo?: number, vibrato = 0) {
    const ctx = this.ready('sfx');
    if (!ctx || !this.master) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    if (vibrato > 0) {
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = 5.5;
      depth.gain.value = freq * vibrato * 0.1;
      lfo.connect(depth);
      depth.connect(osc.frequency);
      lfo.start(now);
      lfo.stop(now + duration + 0.05);
    }
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, now);
    out.gain.exponentialRampToValueAtTime(volume, now + Math.min(0.04, duration / 4));
    out.gain.setValueAtTime(volume, now + duration * 0.7);
    out.gain.exponentialRampToValueAtTime(0.001, now + duration);
    for (const f of formants) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f;
      bp.Q.value = 4;
      osc.connect(bp);
      bp.connect(out);
    }
    out.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  playSurprise() {
    this.tone(380, 0.12, 'triangle', 0.2, 760);
    this.tone(760, 0.1, 'triangle', 0.14, 1200, 0.1);
  }
  playFalconCelebrate() {
    [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => this.tone(n, i === 3 ? 0.28 : 0.1, 'triangle', 0.22, undefined, i * 0.1));
  }
  playCountdownTick() {
    this.tone(880, 0.07, 'square', 0.12);
  }
  playVictoryFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5];
    const delays = [0, 0.11, 0.22, 0.34, 0.5, 0.62];
    notes.forEach((n, i) => this.tone(n, i === notes.length - 1 ? 0.45 : 0.14, 'triangle', 0.22, undefined, delays[i]));
  }

  // ---- Music ----------------------------------------------------------------
  startMusic(fast = false) {
    this.musicWanted = true;
    this.musicFast = fast;
    if (!this.prefs.musicEnabled || typeof window === 'undefined') return;
    this.haltMusicTimer();
    const intervalMs = fast ? 175 : 260;
    // Original oompah-style carnival loop
    const melody = [523, 659, 784, 659, 587, 698, 880, 698, 523, 659, 784, 1046, 880, 784, 659, 587];
    const bass = [131, 196, 131, 196, 147, 220, 147, 220, 131, 196, 131, 196, 175, 196, 131, 196];
    this.musicTimer = window.setInterval(() => {
      const idx = this.stepIndex++ % melody.length;
      this.tone(melody[idx], 0.14, 'triangle', 0.04, undefined, 0, 'music');
      this.tone(bass[idx], 0.18, 'sine', 0.05, undefined, 0, 'music');
    }, intervalMs);
  }

  setMusicFast(fast: boolean) {
    if (this.musicFast === fast) return;
    this.musicFast = fast;
    if (this.musicTimer !== null) this.startMusic(fast);
  }

  stopMusic() {
    this.musicWanted = false;
    this.haltMusicTimer();
  }

  private haltMusicTimer() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  // ---- Meme audio -------------------------------------------------------------
  playMemeAudio(url: string) {
    if (!this.prefs.memeAudioEnabled || this.prefs.masterVolume <= 0) return;
    this.stopMemeAudio();
    const a = new Audio(url);
    a.volume = this.prefs.masterVolume;
    a.play().catch(() => {
      /* autoplay blocked or file missing: memes still show silently */
    });
    this.memeAudio = a;
  }

  stopMemeAudio() {
    if (this.memeAudio) {
      this.memeAudio.pause();
      this.memeAudio = null;
    }
  }
}

export const soundEngine = new SoundEngine();
