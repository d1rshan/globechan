/**
 * Tiny synthesized sound effects (Web Audio): no audio files to download.
 * Soft sine/triangle tones with quick envelopes, kept quiet on purpose.
 * Muting is remembered in localStorage and toggled from the header button.
 */
const KEY = 'geo-game:muted';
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
  window.dispatchEvent(new Event('geo-sound'));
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
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + (o.attack ?? 0.012));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

const notes = (fs: number[], step: number, dur: number, o?: ToneOpts) => fs.forEach((f, i) => tone(f, i * step, dur, o));

export const sfx = {
  /** Button press: a soft little pop. */
  tap: () => tone(560, 0, 0.09, { to: 760, vol: 0.07, type: 'triangle' }),
  /** New round: gentle rising swoosh while the globe turns. */
  swoosh: () => tone(260, 0, 0.45, { to: 620, vol: 0.05, attack: 0.12 }),
  /** Autocorrect fixed the spelling: two quick high blips. */
  fix: () => notes([1175, 1568], 0.07, 0.09, { vol: 0.06 }),
  /** Placed a pin on the globe. */
  pin: () => tone(720, 0, 0.14, { to: 420, vol: 0.09, type: 'triangle' }),
  /** Not a name we know / ambiguous: a neutral "hm?". */
  hm: () => notes([440, 392], 0.09, 0.12, { vol: 0.06, type: 'triangle' }),
  /** Wrong guess: a soft low "bonk". */
  wrong: () => tone(300, 0, 0.28, { to: 180, vol: 0.12, type: 'triangle' }),
  /** Right answer: bright little arpeggio. */
  correct: () => notes([523.25, 659.25, 783.99, 1046.5], 0.075, 0.32, { vol: 0.1, type: 'triangle' }),
  /** Close, or correct on a later try. */
  close: () => notes([523.25, 659.25], 0.1, 0.3, { vol: 0.09, type: 'triangle' }),
  /** Missed: two descending notes, not too sad. */
  miss: () => notes([392, 311.13], 0.14, 0.35, { vol: 0.09, type: 'triangle' }),
  /** End of the game. */
  fanfare: () => {
    notes([523.25, 659.25, 783.99], 0.11, 0.25, { vol: 0.09, type: 'triangle' });
    [523.25, 659.25, 783.99, 1046.5].forEach((f) => tone(f, 0.36, 0.9, { vol: 0.06, type: 'triangle' }));
  },
};

/** Wires the header's sound on/off button. */
export function bindSoundToggle(btn: HTMLButtonElement): void {
  const paint = () => {
    const m = isMuted();
    btn.textContent = m ? '🔇' : '🔊';
    btn.setAttribute('aria-pressed', String(!m));
    btn.title = m ? 'Sound off' : 'Sound on';
  };
  paint();
  window.addEventListener('geo-sound', paint);
  btn.addEventListener('click', () => {
    setMuted(!isMuted());
    paint();
    sfx.tap();
  });
}
