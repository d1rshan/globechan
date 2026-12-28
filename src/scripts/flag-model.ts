import {
  BufferAttribute, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial,
  PlaneGeometry, SphereGeometry, Texture,
} from 'three';

// Model space starts at the foot of the staff. The same rig flies out of the
// traveller's mitten and lands on the globe, with a smaller texture for distant posts.
export class FlagModel extends Group {
  private readonly fabric;
  private readonly texture;
  readonly width: number;
  private readonly height: number;

  constructor(image: HTMLImageElement, miniature = false) {
    super();
    const aspect = image.naturalWidth / image.naturalHeight;
    this.height = Math.min(1.85, 3.55 / aspect);
    this.width = this.height * aspect;

    const wood = new MeshBasicMaterial({ color: 0xd89b68 });
    const gold = new MeshBasicMaterial({ color: 0xffce76 });
    const radius = miniature ? 0.095 : 0.052;
    const staff = new Mesh(new CylinderGeometry(radius, radius, 2.5, 12), wood);
    staff.position.y = 1.2;
    const cap = new Mesh(new SphereGeometry(radius * 1.85, 12, 8), gold);
    cap.position.y = 2.45;
    const base = new Mesh(new SphereGeometry(radius * 2.2, 12, 8), gold);
    base.scale.y = miniature ? 0.85 : 0.45;
    base.position.y = 0.04;
    this.add(staff, cap, base);
    for (const mesh of [staff, cap, base]) {
      const normals = mesh.geometry.attributes.normal;
      const tint = new BufferAttribute(new Float32Array(normals.count * 3), 3);
      for (let i = 0; i < normals.count; i++) {
        const l = 0.94 + 0.18 * (normals.getY(i) - normals.getX(i)) + 0.13 * normals.getZ(i);
        tint.setXYZ(i, l, l, l);
      }
      mesh.geometry.setAttribute('color', tint);
      mesh.material.vertexColors = true;
    }

    let source: HTMLImageElement | HTMLCanvasElement = image;
    if (miniature) {
      source = document.createElement('canvas');
      source.width = Math.round(this.width * 36);
      source.height = Math.round(this.height * 36);
      source.getContext('2d')!.drawImage(image, 0, 0, source.width, source.height);
    }
    this.texture = new Texture(source);
    this.texture.needsUpdate = true;
    const grid = new PlaneGeometry(1, 1, miniature ? 12 : 42, miniature ? 4 : 16);
    grid.setAttribute('color', new BufferAttribute(new Float32Array(grid.attributes.position.count * 3), 3));
    this.fabric = new Mesh(grid, new MeshBasicMaterial({
      map: this.texture, side: DoubleSide, alphaTest: 0.45, vertexColors: true,
    }));
    this.fabric.position.set(radius * 0.8, 2.31, 0);
    this.add(this.fabric);
    this.wave(0);
  }

  wave(t: number): void {
    const { position, uv, color } = this.fabric.geometry.attributes;
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i);
      const v = 1 - uv.getY(i);
      const phase = u * 8.6 - t * 4.3 + v * 0.8;
      const fold = Math.sin(phase) + 0.24 * Math.sin(phase * 2 + v);
      const gust = Math.sin(u * 5 - t * 2.8);
      // All displacements vanish along the hoist. Light follows the slope
      // of the moving folds, independent of the globe's custom land shader.
      const z = this.width * u * (0.073 * fold + 0.04 * gust);
      const y = -this.height * v + u * (0.115 * gust + 0.055 * fold - 0.065);
      position.setXYZ(i, this.width * u * (1 - 0.03 * u * fold * fold), y, z);
      const light = 0.96 + (0.065 + 0.1 * u) * Math.cos(phase) - 0.035 * v;
      color.setXYZ(i, light, light, light + 0.025);
    }
    position.needsUpdate = color.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
    this.traverse(child => {
      if (child instanceof Mesh) {
        child.geometry.dispose();
        child.material.dispose();
      }
    });
  }
}
