/**
 * Tiny synthesized sound effects (Web Audio): no audio files to download.
 * Soft sine/triangle tones with quick envelopes, kept quiet on purpose.
 * Muting is remembered in localStorage and toggled from the header button.
 */
const KEY = 'globechan:muted';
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
  window.dispatchEvent(new Event('globechan-sound'));
}

function audio(): AudioContext | null {
  if (isMuted()) return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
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
  /** Right answer: bright little arpeggio. */
  correct: () => notes([523.25, 659.25, 783.99, 1046.5], 0.075, 0.32, { vol: 0.1, type: 'triangle' }),
  /** Close, or correct on a later try. */
  close: () => notes([523.25, 659.25], 0.1, 0.3, { vol: 0.09, type: 'triangle' }),
  /** Missed: two descending notes, not too sad. */
  miss: () => notes([392, 311.13], 0.14, 0.35, { vol: 0.09, type: 'triangle' }),
  /** Blitz: a country named. Climbs a pentatonic scale as the combo grows, so a hot streak sings. */
  ding: (combo = 0) => {
    const steps = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    const f = 587.33 * Math.pow(2, steps[Math.min(combo, steps.length - 1)] / 12);
    tone(f, 0, 0.22, { vol: 0.09, type: 'triangle' });
    tone(f * 2, 0.045, 0.16, { vol: 0.035 });
  },
  /** Blitz: already named, or not in this quiz. */
  nope: () => tone(360, 0, 0.12, { to: 300, vol: 0.05, type: 'triangle' }),
  /** Blitz countdown, like a kart race start: three beeps on the same note, then a higher,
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
  /** Blitz: the last seconds ticking away. */
  tick: () => tone(1200, 0, 0.04, { vol: 0.03, type: 'square' }),
  /** Learn: a skill's level went up. A quick rising chime. */
  levelUp: () => notes([659.25, 880, 1174.66], 0.07, 0.26, { vol: 0.08, type: 'triangle' }),
  /** Learn: a country unlocked. A soft thump, then a sparkle. */
  unlock: () => {
    tone(160, 0, 0.18, { to: 90, vol: 0.14, type: 'triangle', lp: 900 });
    notes([783.99, 1046.5, 1318.5], 0.06, 0.3, { vol: 0.06, type: 'triangle' });
  },
  /** Learn: a stamp lands (both skills Known). A firmer thump and a bright chord. */
  stamp: () => {
    tone(130, 0, 0.22, { to: 70, vol: 0.16, type: 'triangle', lp: 700 });
    [523.25, 659.25, 783.99].forEach((f) => tone(f, 0.12, 0.6, { vol: 0.05, type: 'triangle' }));
  },
  /** Learn: gold (both skills Mastered). The stamp, then a shimmer climbing an octave. */
  gold: () => {
    tone(130, 0, 0.22, { to: 70, vol: 0.16, type: 'triangle', lp: 700 });
    notes([783.99, 987.77, 1174.66, 1567.98], 0.07, 0.5, { vol: 0.05, type: 'triangle', vibrato: 4 });
  },
  /** End of the game. */
  fanfare: () => {
    notes([523.25, 659.25, 783.99], 0.11, 0.25, { vol: 0.09, type: 'triangle' });
    [523.25, 659.25, 783.99, 1046.5].forEach((f) => tone(f, 0.36, 0.9, { vol: 0.06, type: 'triangle' }));
  },
};
