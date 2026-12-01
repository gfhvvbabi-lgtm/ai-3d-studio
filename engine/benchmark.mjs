import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {summarizeFrames} from './performance.mjs';

export const triangleTargets = [10000, 50000, 100000, 250000, 500000, 1000000];

export function buildBenchmark(model, target, batching) {
  const count = Math.ceil(target / 48);
  const near = new T.BoxGeometry(0.65, 0.9, 0.65, 2, 2, 2);
  const far = new T.BoxGeometry(0.65, 0.9, 0.65);
  const material = new T.MeshStandardMaterial({color: 0x54c5e5, roughness: 0.6});
  const columns = Math.ceil(Math.sqrt(count));
  const size = 8;
  const batches = [];
  const matrix = new T.Matrix4();
  for (let z = 0; z < columns; z += size) {
    for (let x = 0; x < columns; x += size) {
      const positions = [];
      for (let row = z; row < Math.min(z + size, columns); row++) {
        for (let col = x; col < Math.min(x + size, columns); col++) {
          const index = row * columns + col;
          if (index >= count) break;
          positions.push([col - columns / 2, 0.55 + (index % 7) * 0.09, row - columns / 2]);
        }
      }
      if (!positions.length) continue;
      const group = new T.Group();
      group.position.set(x + size / 2 - columns / 2, 0, z + size / 2 - columns / 2);
      if (batching === 'mesh') {
        for (const [px, py, pz] of positions) {
          const mesh = new T.Mesh(near, material);
          mesh.position.set(px - group.position.x, py, pz - group.position.z);
          group.add(mesh);
        }
      } else if (batching === 'merged') {
        const pieces = positions.map(([px, py, pz]) =>
          near.clone().translate(px - group.position.x, py, pz - group.position.z));
        const geometry = mergeGeometries(pieces);
        for (const piece of pieces) piece.dispose();
        group.add(new T.Mesh(geometry, material));
      } else {
        const batch = new T.InstancedMesh(near, material, positions.length);
        positions.forEach(([px, py, pz], index) => {
          matrix.makeTranslation(px - group.position.x, py, pz - group.position.z);
          batch.setMatrixAt(index, matrix);
        });
        group.add(batch);
        batches.push([group, batch]);
      }
      model.add(group);
    }
  }
  if (batching === 'merged') near.dispose();
  if (batching !== 'lod') far.dispose();
  const origin = new T.Vector3();
  return {
    count,
    update(camera) {
      if (batching !== 'lod') return;
      for (const [group, batch] of batches) {
        group.getWorldPosition(origin);
        const distance = origin.distanceToSquared(camera.position);
        if (batch.geometry === near && distance > 35 ** 2) batch.geometry = far;
        if (batch.geometry === far && distance < 30 ** 2) batch.geometry = near;
      }
    },
    cleanup() {
      if (batching !== 'lod') return;
      // Restore traversal ownership of the shared high-detail geometry.
      for (const [, batch] of batches) batch.geometry = near;
      far.dispose();
    },
  };
}

export class BenchmarkRun {
  #started;
  #frames = [];
  #slow = 0;
  #duration = 0;

  push(timestamp, frame) {
    this.#started ??= timestamp;
    if (timestamp - this.#started < 900) return null;
    this.#duration += frame;
    this.#frames.push(frame);
    this.#slow = frame > 125 ? this.#slow + 1 : 0;
    const stopped = this.#slow >= 4 || frame >= 1000;
    if (!stopped && this.#duration < 3500) return null;
    return {...summarizeFrames(this.#frames), stopped};
  }
}
