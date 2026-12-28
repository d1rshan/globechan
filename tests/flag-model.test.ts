import { Mesh, PlaneGeometry } from 'three';
import { expect, it } from 'vitest';
import { FlagModel } from '../src/scripts/flag-model';

it.each([1, 2, 0.82, 1.5])('pins the hoist while the %s aspect flag waves in depth', aspect => {
  const model = new FlagModel({ naturalWidth: 100 * aspect, naturalHeight: 100 } as HTMLImageElement);
  const cloth = model.children.find(child => child instanceof Mesh && child.geometry instanceof PlaneGeometry) as Mesh;
  const { position, uv } = cloth.geometry.attributes;
  const before = position.clone();
  model.wave(0.45);
  const hoist = [];
  let excursion = 0;
  for (let i = 0; i < position.count; i++) {
    if (uv.getX(i) === 0) {
      expect(position.getX(i)).toBe(0);
      expect(position.getY(i)).toBe(before.getY(i));
      expect(Math.abs(position.getZ(i))).toBe(0);
      hoist.push(position.getY(i));
    } else {
      excursion = Math.max(excursion, Math.abs(position.getZ(i) - before.getZ(i)));
    }
  }
  expect(model.width / (Math.max(...hoist) - Math.min(...hoist))).toBeCloseTo(aspect);
  expect(excursion).toBeGreaterThan(0.1);
  model.dispose();
});
