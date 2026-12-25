/** Feet that don't slide: where a foot is at any moment of a stride, seen from the body. */
import type { Object3D } from 'three';
import { Quaternion, Vector3 } from 'three';

const { PI, sin, floor } = Math;

export interface Foot {
  /** Units ahead of (or behind) where it stands at rest. */
  z: number;
  /** 0 on the ground, up to 1 halfway through the air. */
  lift: number;
  /** Share of its way through the air, 0 while on the ground. */
  swing: number;
}

/**
 * It lands at phase π and goes back as fast as the ground does, for `duty` of the stride; the rest it
 * swings forward again. `step`: units covered by a whole stride. Short strides need little duty.
 */
export function footfall(phase: number, step: number, duty: number): Foot {
  const at = (phase - PI) / (2 * PI);
  const p = at - floor(at);
  const far = (step * duty) / 2;
  if (p < duty) return { z: far - p * step, lift: 0, swing: 0 };
  const q = (p - duty) / (1 - duty);
  // Still going back as it leaves, and again as it comes down: no kink at either end.
  const v = -step * (1 - duty) * 0.6;
  const z = far * (6 * q * q - 4 * q * q * q - 1) + v * (q - 3 * q * q + 2 * q * q * q);
  return { z, lift: sin(PI * q), swing: q };
}

const back = new Quaternion();

/** A point in the space the body stands in, as seen from inside the leaning, bobbing body (not scaled). */
export function fromInside(body: Object3D, p: Vector3): Vector3 {
  return p.sub(body.position).applyQuaternion(back.copy(body.quaternion).invert());
}
