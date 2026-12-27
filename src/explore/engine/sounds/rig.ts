/**
 * What every sound of a world is built with: a gain per channel, one soft echo, noise to filter,
 * and one-shot notes that clean up after themselves. All times are the audio clock's, so
 * nothing depends on the frame rate.
 */
export type Channel = 'steps' | 'engine' | 'hooves' | 'horn' | 'bumps' | 'wind' | 'sea' | 'birds' | 'ambience' | 'music';

/** Where sound goes: the site's audio context and output, or an offline one to measure with. */
export interface Host {
  ac: BaseAudioContext;
  out: AudioNode;
}

export interface Note {
  /** Audio-clock time; now by default. */
  at?: number;
  dur: number;
  /** Peak. The site's button tap is 0.07. */
  vol: number;
  type?: OscillatorType;
  /** Glide to this frequency by the end. */
  to?: number;
  attack?: number;
  /** Low-pass filter, Hz. */
  lp?: number;
  /** -1 left to 1 right. */
  pan?: number;
  /** Wobble: Hz, and how deep in Hz. */
  wobble?: readonly [rate: number, depth: number];
  /** Holds until this share of the note before fading. */
  hold?: number;
  /** How much also goes to the echo. */
  echo?: number;
}

export interface Puff extends Omit<Note, 'type' | 'to' | 'wobble' | 'lp'> {
  /** The noise is a band around this frequency; `q` is how narrow. */
  band: number;
  to?: number;
  q?: number;
}

const SILENCE = 0.0001;

export class Rig {
  readonly ac: BaseAudioContext;
  /** Everything passes here: the fade in and out. */
  private bus: GainNode;
  private channels = new Map<Channel, { gain: GainNode; level: number }>();
  private echo: ConvolverNode;
  private hiss: AudioBuffer;
  /** Sources still sounding, and how to let go of each. */
  private live = new Map<AudioScheduledSourceNode, () => void>();
  private aims = new WeakMap<AudioParam, number>();
  private over = false;

  constructor(host: Host, levels: Record<Channel, number>, readonly random: () => number = Math.random) {
    const { ac } = host;
    this.ac = ac;
    this.bus = ac.createGain();
    this.bus.gain.setValueAtTime(0, ac.currentTime);
    this.bus.gain.linearRampToValueAtTime(1, ac.currentTime + 1.2);
    this.bus.connect(host.out);
    for (const [name, level] of Object.entries(levels) as [Channel, number][]) {
      const gain = ac.createGain();
      gain.gain.value = level;
      gain.connect(this.bus);
      this.channels.set(name, { gain, level });
    }
    this.hiss = this.makeHiss();
    this.echo = ac.createConvolver();
    this.echo.buffer = this.makeRoom();
    this.echo.connect(this.bus);
  }

  get now(): number {
    return this.ac.currentTime;
  }

  /** How many sources are sounding. */
  get sounding(): number {
    return this.live.size;
  }

  between(a: number, b: number): number {
    return a + this.random() * (b - a);
  }

  channel(c: Channel): GainNode {
    return this.channels.get(c)!.gain;
  }

  /** Turns a channel down to a share of its level (1 is all of it). */
  duck(c: Channel, share: number, tau = 0.25): void {
    const { gain, level } = this.channels.get(c)!;
    this.glide(gain.gain, level * share, tau);
  }

  /** Eases a parameter to a value. Asking for the same again costs nothing. */
  glide(p: AudioParam, value: number, tau: number): void {
    const was = this.aims.get(p);
    if (was !== undefined && Math.abs(value - was) <= Math.abs(was) * 0.004) return;
    this.aims.set(p, value);
    p.setTargetAtTime(value, this.now, tau);
  }

  /** Low-passed pink-ish noise, a few seconds to loop, its end faded into its start. */
  private makeHiss(): AudioBuffer {
    const { ac } = this;
    const n = Math.floor(ac.sampleRate * 5);
    const lap = Math.floor(ac.sampleRate * 0.5);
    const raw = new Float32Array(n + lap);
    let a = 0;
    let b = 0;
    for (let i = 0; i < raw.length; i++) {
      const w = Math.random() * 2 - 1;
      a = 0.985 * a + w * 0.09;
      b = 0.8 * b + w * 0.2;
      raw[i] = a + b * 0.6;
    }
    const buffer = ac.createBuffer(1, n, ac.sampleRate);
    const d = buffer.getChannelData(0);
    for (let i = 0; i < n; i++) {
      // Equal-power, or the seam would dip.
      const k = Math.min(1, i / lap);
      d[i] = i < lap ? raw[i] * Math.sin((k * Math.PI) / 2) + raw[n + i] * Math.cos((k * Math.PI) / 2) : raw[i];
    }
    return buffer;
  }

  /** The echo of a soft, open place: dull, and gone in about a second. */
  private makeRoom(): AudioBuffer {
    const { ac } = this;
    const n = Math.floor(ac.sampleRate * 1.3);
    const buffer = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buffer.getChannelData(c);
      let y = 0;
      for (let i = 0; i < n; i++) {
        const t = i / n;
        // Duller as it fades.
        y += (Math.random() * 2 - 1 - y) * (0.32 - 0.26 * t);
        d[i] = y * Math.exp(-5.5 * t) * (1 - t) * Math.min(1, i / (ac.sampleRate * 0.012));
      }
    }
    return buffer;
  }

  /** Starts a source, and frees the nodes behind it when it ends. */
  start(src: AudioScheduledSourceNode, nodes: AudioNode[], at: number, until?: number, offset?: number): void {
    const free = () => {
      this.live.delete(src);
      for (const n of [src, ...nodes]) n.disconnect();
    };
    src.onended = free;
    this.live.set(src, free);
    if (offset === undefined) src.start(at);
    else (src as AudioBufferSourceNode).start(at, offset);
    if (until !== undefined) src.stop(until);
  }

  /** Noise that goes on until stopped; the caller wires it up. */
  noise(rate = 1): AudioBufferSourceNode {
    const src = this.ac.createBufferSource();
    src.buffer = this.hiss;
    src.loop = true;
    src.playbackRate.value = rate;
    return src;
  }

  private out(c: Channel, o: { pan?: number; echo?: number }, nodes: AudioNode[], last: AudioNode): void {
    if (o.pan) {
      const p = this.ac.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, o.pan));
      last = last.connect(p);
      nodes.push(p);
    }
    last.connect(this.channel(c));
    if (o.echo) {
      const send = this.ac.createGain();
      // Before the channel's own gain, so its level has to be applied here too.
      send.gain.value = o.echo * this.channel(c).gain.value;
      last.connect(send).connect(this.echo);
      nodes.push(send);
    }
  }

  private envelope(o: Note | Puff, t: number, attack: number): GainNode {
    const g = this.ac.createGain();
    // From the start: a source can begin a sample before the first event, at full volume, and tick.
    g.gain.value = 0;
    g.gain.setValueAtTime(SILENCE, t);
    g.gain.exponentialRampToValueAtTime(Math.max(o.vol, SILENCE), t + attack);
    if (o.hold) g.gain.setValueAtTime(Math.max(o.vol, SILENCE), t + attack + (o.dur - attack) * o.hold);
    g.gain.exponentialRampToValueAtTime(SILENCE, t + o.dur);
    return g;
  }

  /** One note. */
  tone(c: Channel, freq: number, o: Note): void {
    const { ac } = this;
    const t = Math.max(o.at ?? 0, this.now);
    const osc = ac.createOscillator();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + o.dur);
    const g = this.envelope(o, t, o.attack ?? 0.008);
    const nodes: AudioNode[] = [g];
    let last: AudioNode = osc;
    if (o.lp) {
      const f = ac.createBiquadFilter();
      f.frequency.value = o.lp;
      last = last.connect(f);
      nodes.push(f);
    }
    last.connect(g);
    if (o.wobble) {
      const lfo = ac.createOscillator();
      const depth = ac.createGain();
      lfo.frequency.value = o.wobble[0];
      depth.gain.setValueAtTime(o.wobble[1], t);
      depth.gain.linearRampToValueAtTime(o.wobble[1] * 0.2, t + o.dur);
      lfo.connect(depth).connect(osc.frequency);
      this.start(lfo, [depth], t, t + o.dur + 0.02);
    }
    this.out(c, o, nodes, g);
    this.start(osc, nodes, t, t + o.dur + 0.02);
  }

  /** One puff of noise. */
  puff(c: Channel, o: Puff): void {
    const { ac } = this;
    const t = Math.max(o.at ?? 0, this.now);
    const src = this.noise();
    const f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(o.band, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + o.dur);
    f.Q.value = o.q ?? 0.8;
    const g = this.envelope(o, t, o.attack ?? 0.004);
    const nodes: AudioNode[] = [f, g];
    src.connect(f).connect(g);
    this.out(c, o, nodes, g);
    // From anywhere in the noise, so that no two are the same.
    this.start(src, nodes, t, t + o.dur + 0.02, this.random() * 4);
  }

  /** Fades everything out and lets go of it. The rig is finished after this. */
  dispose(): void {
    if (this.over) return;
    this.over = true;
    const t = this.now;
    this.bus.gain.cancelScheduledValues(t);
    this.bus.gain.setTargetAtTime(0, t, 0.02);
    const sources = [...this.live.keys()];
    const end = () => {
      this.live.forEach((free) => free());
      this.bus.disconnect();
      this.echo.disconnect();
      this.channels.forEach(({ gain }) => gain.disconnect());
    };
    // Already scheduled ones too: a later stop() replaces an earlier one.
    for (const s of sources) s.stop(t + 0.15);
    const last = sources.at(-1);
    if (last) last.addEventListener('ended', end);
    else end();
  }
}
