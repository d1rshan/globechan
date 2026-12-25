/**
 * Keys, mouse and touch, turned into one push (x right, y forward), a hop, a look and a zoom.
 * A mouse is captured while you play, so moving it looks around. Phones get a thumb stick;
 * dragging anywhere else looks around, two fingers zoom.
 */
import { clamp } from '../geometry';

const KEYS: Record<string, [number, number]> = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};

const RUN = ['ShiftLeft', 'ShiftRight'];
/** Pushing the thumb stick (nearly) all the way runs; up to there it walks. */
const FULL = 0.94;

/** A captured mouse turns the camera less per pixel than a drag. */
const MOUSE = 0.45;

export class Controls {
  /** Off while a card or sheet is open. */
  enabled = false;
  /** Gathered since the last `take`. */
  private look = { x: 0, y: 0, zoom: 1 };
  private held = new Set<string>();
  private stick = { x: 0, y: 0 };
  private hopped = false;
  /** The browser won't capture the mouse: its plain movement looks around instead. */
  private refused = false;
  private fingers = new Map<number, { x: number; y: number }>();
  private off = new AbortController();

  constructor(
    private view: HTMLElement,
    private pad: HTMLElement,
    onAction: () => void
  ) {
    const o = { signal: this.off.signal };
    window.addEventListener('keydown', (e) => {
      if (!this.enabled || e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.target as HTMLElement).closest?.('input, textarea, dialog, .popover')) return;
      if (KEYS[e.code] || RUN.includes(e.code)) {
        this.held.add(e.code);
        e.preventDefault();
      } else if (e.code === 'Space') {
        if (!e.repeat) this.hop();
        e.preventDefault();
      } else if (e.code === 'KeyE' && !e.repeat) onAction();
    }, o);
    window.addEventListener('keyup', (e) => void this.held.delete(e.code), o);
    window.addEventListener('blur', () => this.release(), o);

    document.addEventListener('pointerlockchange', () => this.fingers.clear(), o);
    view.addEventListener('pointerdown', (e) => {
      if (this.captured) return;
      // Esc gave the mouse back: a click takes it again. If the browser won't, this is a drag.
      if (e.pointerType === 'mouse') this.capture();
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      view.setPointerCapture(e.pointerId);
    }, o);
    view.addEventListener('pointermove', (e) => {
      if (this.captured || (this.refused && e.pointerType === 'mouse' && !this.fingers.size)) {
        if (!this.enabled) return;
        // Clamped: some browsers report a wild jump now and then.
        this.look.x += clamp(e.movementX, -200, 200) * MOUSE;
        this.look.y += clamp(e.movementY, -200, 200) * MOUSE;
        return;
      }
      const f = this.fingers.get(e.pointerId);
      if (!f) return;
      const other = [...this.fingers].find(([id]) => id !== e.pointerId)?.[1];
      if (other) {
        const was = Math.hypot(f.x - other.x, f.y - other.y);
        const now = Math.hypot(e.clientX - other.x, e.clientY - other.y);
        if (was > 0 && now > 0) this.look.zoom *= was / now;
      } else {
        this.look.x += e.clientX - f.x;
        this.look.y += e.clientY - f.y;
      }
      f.x = e.clientX;
      f.y = e.clientY;
    }, o);
    for (const t of ['pointerup', 'pointercancel'] as const) view.addEventListener(t, (e) => void this.fingers.delete(e.pointerId), o);
    view.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.look.zoom *= Math.exp(clamp(e.deltaY, -80, 80) * 0.002);
    }, { ...o, passive: false });

    let thumb: number | null = null;
    const knob = pad.firstElementChild as HTMLElement;
    const move = (e: PointerEvent) => {
      const r = pad.getBoundingClientRect();
      const reach = r.width * 0.36;
      let x = (e.clientX - r.left - r.width / 2) / reach;
      let y = (e.clientY - r.top - r.height / 2) / reach;
      const d = Math.max(1, Math.hypot(x, y));
      x /= d;
      y /= d;
      this.stick = { x, y: -y };
      knob.style.transform = `translate(${x * reach}px, ${y * reach}px)`;
    };
    pad.addEventListener('pointerdown', (e) => {
      thumb = e.pointerId;
      pad.setPointerCapture(thumb);
      move(e);
    }, o);
    pad.addEventListener('pointermove', (e) => e.pointerId === thumb && move(e), o);
    for (const t of ['pointerup', 'pointercancel'] as const)
      pad.addEventListener(t, (e) => {
        if (e.pointerId !== thumb) return;
        thumb = null;
        this.release();
      }, o);
  }

  get push(): { x: number; y: number; run: boolean } {
    if (!this.enabled) return { x: 0, y: 0, run: false };
    let { x, y } = this.stick;
    const thumb = Math.hypot(x, y);
    if (thumb) {
      // Walking pace over most of the way out.
      x /= FULL;
      y /= FULL;
    }
    for (const k of this.held) {
      x += KEYS[k]?.[0] ?? 0;
      y += KEYS[k]?.[1] ?? 0;
    }
    const d = Math.max(1, Math.hypot(x, y));
    return { x: x / d, y: y / d, run: thumb > FULL || RUN.some((k) => this.held.has(k)) };
  }

  /** Space, or its button: a hop, or a ride's horn. */
  hop(): void {
    if (this.enabled) this.hopped = true;
  }

  takeHop(): boolean {
    const { hopped } = this;
    this.hopped = false;
    return hopped;
  }

  /** True while the player has the camera: it doesn't drift by itself. */
  get looking(): boolean {
    return this.captured || this.fingers.size > 0;
  }

  private get captured(): boolean {
    return document.pointerLockElement === this.view;
  }

  /** Hides the mouse and lets it turn the camera. Where the browser refuses, see `refused`. */
  capture(): void {
    if (!this.enabled || this.captured || !matchMedia('(pointer: fine)').matches) return;
    if (!this.view.requestPointerLock) {
      this.refused = true;
      return;
    }
    // Older Safari returns nothing, not a promise. A "no" just after Esc is only for now.
    void (this.view.requestPointerLock() as Promise<void> | undefined)?.then(
      () => (this.refused = false),
      (err: DOMException) => (this.refused = err.name === 'WrongDocumentError' || err.name === 'NotSupportedError')
    );
  }

  /** Gives the mouse back, for cards and buttons. */
  free(): void {
    if (this.captured) document.exitPointerLock();
  }

  takeLook() {
    const l = this.look;
    this.look = { x: 0, y: 0, zoom: 1 };
    return l;
  }

  /** Lets go of everything: keys held while a card opens would otherwise stick. */
  release(): void {
    this.held.clear();
    this.hopped = false;
    this.stick = { x: 0, y: 0 };
    (this.pad.firstElementChild as HTMLElement).style.transform = '';
  }

  dispose(): void {
    this.free();
    this.off.abort();
  }
}
