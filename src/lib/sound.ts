/**
 * Tiny synthesized sound effects (Web Audio): no audio files to download.
 * Soft sine/triangle tones with quick envelopes, kept quiet on purpose.
 * Muting is remembered in localStorage and toggled from the header button.
 */
const KEY = 'globechan:muted';
/** Everything goes through this. */
const VOLUME = 0.5;
let ctx: AudioContext | null = null;
let master: GainNode | null = null;

export function isMuted(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function setMuted(m: boolean): void {
  try {
    localStorage.setItem(KEY, m ? '1' : '0');
  } catch {
    /* private mode: just don't remember */
  }
  if (ctx && master) {
    // What is still ringing goes quiet too, without a click.
    const { gain } = master;
    gain.cancelScheduledValues(ctx.currentTime);
    if (m) gain.setTargetAtTime(0, ctx.currentTime, 0.012);
    else gain.setValueAtTime(VOLUME, ctx.currentTime);
  }
  window.dispatchEvent(new Event('globechan-sound'));
}

/**
 * For longer sounds than these (a world's): where to play them, or null while there should be
 * none. Never makes the audio context: the first effect after a click does, as browsers ask.
 */
export function soundOutput(): { ac: AudioContext; out: AudioNode } | null {
  return ctx?.state === 'running' && master && !isMuted() ? { ac: ctx, out: master } : null;
}

let sleep = 0;
/** Stops the audio clock once everything has faded: for a hidden tab. */
export function sleepSound(): void {
  clearTimeout(sleep);
  sleep = window.setTimeout(() => void ctx?.suspend(), 250);
}
export function wakeSound(): void {
  clearTimeout(sleep);
  if (ctx && !isMuted()) void ctx.resume();
}

function audio(): AudioContext | null {
  if (isMuted()) return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = VOLUME;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

interface ToneOpts {
  type?: OscillatorType;
  vol?: number;
  /** Glide to this frequency over the note. */
  to?: number;
  attack?: number;
  /** Soften with a low-pass filter at this frequency (Hz). */
  lp?: number;
  /** Wobble the pitch by this many Hz, six times a second. */
  vibrato?: number;
  /** Hold near full volume for this share of the note before fading (0-1). */
  hold?: number;
}

function tone(freq: number, at: number, dur: number, o: ToneOpts = {}): void {
  const ac = audio();
  if (!ac || !master) return;
  const t = ac.currentTime + at;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
  const vol = o.vol ?? 0.12;
  const attack = o.attack ?? 0.012;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  if (o.hold) g.gain.setValueAtTime(vol * 0.85, t + attack + (dur - attack) * o.hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let out: AudioNode = osc;
  if (o.lp) {
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = o.lp;
    out = osc.connect(f);
  }
  if (o.vibrato) {
    const lfo = ac.createOscillator();
    const depth = ac.createGain();
    lfo.frequency.value = 6;
    depth.gain.value = o.vibrato;
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + dur + 0.02);
  }
  out.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

const notes = (fs: number[], step: number, dur: number, o?: ToneOpts) => fs.forEach((f, i) => tone(f, i * step, dur, o));

let noiseBuf: AudioBuffer | null = null;
/** A short puff of filtered noise: the papery part of a stamp. */
function noise(at: number, dur: number, vol: number, lp: number): void {
  const ac = audio();
  if (!ac || !master) return;
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, Math.ceil(ac.sampleRate * 0.5), ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ac.currentTime + at;
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  const f = ac.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = lp;
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t);
  src.stop(t + dur + 0.02);
}

/** A soft bell: a sine with a quiet octave above, for sparkles. */
const bell = (f: number, at: number, dur: number, vol = 0.045) => {
  tone(f, at, dur, { vol });
  tone(f * 2, at, dur * 0.6, { vol: vol * 0.35 });
};
/** The pentatonic steps a climbing sound walks up (quiz combo, learn streak). */
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const up = (f: number, step: number) => f * Math.pow(2, PENTA[Math.min(step, PENTA.length - 1)] / 12);
/** A soft low thump with a papery puff: something landing. */
const thump = (from: number, vol: number, paper: number) => {
  tone(from, 0, 0.2, { to: from / 2, vol, type: 'triangle', lp: 800 });
  noise(0, 0.08, paper, 1400);
};

export const sfx = {
  /** Button press: a soft little pop. */
  tap: () => tone(560, 0, 0.09, { to: 760, vol: 0.07, type: 'triangle' }),
  /** New round: gentle rising swoosh while the globe turns. */
  swoosh: () => tone(260, 0, 0.45, { to: 620, vol: 0.05, attack: 0.12 }),
  /** Placed a pin on the globe. */
  pin: () => tone(720, 0, 0.14, { to: 420, vol: 0.09, type: 'triangle' }),
  /** Not a name we know: a neutral "hm?". */
  hm: () => notes([440, 392], 0.09, 0.12, { vol: 0.06, type: 'triangle' }),
  /** Wrong guess: a soft low "bonk". */
  wrong: () => tone(300, 0, 0.28, { to: 180, vol: 0.12, type: 'triangle' }),
  /** Right answer: bright little arpeggio. In learn it starts a little higher with each right
   *  answer in a row (`streak`, from 0), up to an octave and a bit: a good run sings. */
  correct: (streak = 0) => {
    const k = Math.pow(2, PENTA[Math.min(streak, 6)] / 12);
    notes([523.25, 659.25, 783.99, 1046.5].map((f) => f * k), 0.075, 0.32, { vol: 0.1, type: 'triangle' });
  },
  /** Close, or correct on a later try. */
  close: () => notes([523.25, 659.25], 0.1, 0.3, { vol: 0.09, type: 'triangle' }),
  /** Missed: two descending notes, not too sad. */
  miss: () => notes([392, 311.13], 0.14, 0.35, { vol: 0.09, type: 'triangle' }),
  /** Timed quiz: a correct answer. Climbs a pentatonic scale as the combo grows, so a hot streak sings. */
  ding: (combo = 0) => {
    const f = up(587.33, combo);
    tone(f, 0, 0.22, { vol: 0.09, type: 'triangle' });
    tone(f * 2, 0.045, 0.16, { vol: 0.035 });
  },
  /** Timed quiz: already named, or not in this quiz. */
  nope: () => tone(360, 0, 0.12, { to: 300, vol: 0.05, type: 'triangle' }),
  /** Quiz countdown, like a kart race start: three beeps on the same note, then a higher,
   *  longer "go!". A soft square wave (filtered) for that arcade feel, with a sine under it. */
  count: () => {
    tone(440, 0, 0.3, { vol: 0.07, type: 'square', lp: 1800, hold: 0.55 });
    tone(440, 0, 0.3, { vol: 0.08, hold: 0.55 });
  },
  go: () => {
    tone(880, 0, 0.95, { vol: 0.08, type: 'square', lp: 2600, hold: 0.6, vibrato: 7 });
    tone(880, 0, 0.95, { vol: 0.09, hold: 0.6, vibrato: 7 });
    tone(1318.5, 0.02, 0.6, { vol: 0.025, hold: 0.4 });
  },
  /** Timed quiz: the last seconds ticking away. */
  tick: () => tone(1200, 0, 0.04, { vol: 0.03, type: 'square' }),
  /** Learn: a skill's level went up. A quick glide up into two little bells. */
  levelUp: () => {
    tone(520, 0, 0.16, { to: 1040, vol: 0.04, attack: 0.05 });
    bell(1046.5, 0.12, 0.35);
    bell(1567.98, 0.2, 0.45, 0.04);
  },
  /** Learn: the build-up as a big moment's card pops in (the hit follows ~0.3 s later). */
  swell: () => tone(320, 0, 0.32, { to: 880, vol: 0.035, attack: 0.22, lp: 2400 }),
  /** Learn: a country unlocked. A soft pop, then a sparkle running up. */
  unlock: () => {
    thump(200, 0.12, 0.05);
    [1046.5, 1318.5, 1567.98, 2093].forEach((f, i) => bell(f, 0.05 + i * 0.055, 0.4, 0.04));
  },
  /** Learn: a stamp lands (both skills Known). A firm papery thump and a warm chord. */
  stamp: () => {
    thump(140, 0.16, 0.12);
    [523.25, 659.25, 783.99].forEach((f) => tone(f, 0.1, 0.7, { vol: 0.045, type: 'triangle' }));
    bell(1567.98, 0.22, 0.5, 0.035);
  },
  /** Learn: gold (both skills Mastered). The stamp, then a shimmer climbing two octaves and a held, wobbly chord. */
  gold: () => {
    thump(140, 0.16, 0.12);
    [783.99, 987.77, 1174.66, 1567.98, 1975.53, 2349.32].forEach((f, i) => bell(f, 0.08 + i * 0.05, 0.5, 0.035));
    [523.25, 659.25, 783.99, 1046.5].forEach((f) => tone(f, 0.38, 1.1, { vol: 0.035, type: 'triangle', vibrato: 4, hold: 0.4 }));
  },
  /** Learn: a moment's card lands in the passport button. A tiny plink. */
  collect: () => {
    tone(880, 0, 0.1, { to: 1320, vol: 0.05 });
    bell(1760, 0.06, 0.18, 0.03);
  },
  /** Explore: something new is in reach. Two tiny notes. */
  near: () => {
    bell(783.99, 0, 0.22, 0.02);
    bell(1174.66, 0.09, 0.3, 0.022);
  },
  /** Explore: a card opens, or closes. A page turned, up or down. */
  cardOpen: () => {
    noise(0, 0.09, 0.03, 1600);
    tone(392, 0, 0.16, { to: 587.33, vol: 0.05, attack: 0.03, type: 'triangle', lp: 1800 });
  },
  cardClose: () => {
    noise(0, 0.07, 0.022, 1300);
    tone(523.25, 0, 0.14, { to: 349.23, vol: 0.045, attack: 0.02, type: 'triangle', lp: 1600 });
  },
  /** Explore: everything in a country found. A thump, a long climb, and a warm chord that stays. */
  allFound: () => {
    thump(160, 0.13, 0.06);
    PENTA.forEach((_, i) => bell(up(523.25, i), 0.08 + i * 0.065, 0.45, 0.034));
    [261.63, 392, 523.25, 659.25, 783.99].forEach((f) => tone(f, 0.82, 1.9, { vol: 0.04, type: 'triangle', attack: 0.05, hold: 0.25 }));
    [1567.98, 2093].forEach((f, i) => bell(f, 1.05 + i * 0.16, 0.9, 0.028));
  },
  /** End of the game. */
  fanfare: () => {
    notes([523.25, 659.25, 783.99], 0.11, 0.25, { vol: 0.09, type: 'triangle' });
    [523.25, 659.25, 783.99, 1046.5].forEach((f) => tone(f, 0.36, 0.9, { vol: 0.06, type: 'triangle' }));
  },
};
