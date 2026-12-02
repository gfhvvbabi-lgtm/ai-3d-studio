import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createBoxBatches} from '../engine/static-instances.mjs';
import {disposeScene} from '../engine/resources.mjs';

test('villa detail groups preserve transforms, materials, bounds and triangle count', () => {
  const root = new T.Group();
  const batches = createBoxBatches();
  const materials = [new T.MeshStandardMaterial(), new T.MeshStandardMaterial()];
  batches.add('Dakpannen', materials[0], 1, 0.1, 0.7, 1, 2, 3, 0.25);
  batches.add('Dakpannen', materials[0], 1, 0.1, 0.7, -1, 2, 3, -0.25);
  batches.add('Dakpannen', materials[1], 1, 0.1, 0.7, 3, 2, 3);
  batches.attachTo(root);

  assert.equal(root.children.length, 2);
  const [first, second] = root.children;
  assert.equal(first.geometry, second.geometry);
  assert.equal(first.material, materials[0]);
  assert.equal(second.material, materials[1]);
  assert.equal(first.count + second.count, 3);
  assert.equal(first.geometry.index.count / 3, 12);
  assert.ok(first.castShadow && first.receiveShadow);
  const matrix = new T.Matrix4();
  first.getMatrixAt(1, matrix);
  assert.ok(new T.Vector3().setFromMatrixPosition(matrix).equals(new T.Vector3(-1, 2, 3)));
  assert.ok(Math.abs(Math.atan2(matrix.elements[1], matrix.elements[0]) + 0.25) < 1e-6);
  assert.ok(first.boundingBox.min.x < -1 && first.boundingBox.max.x > 1);
  let disposals = 0;
  first.geometry.addEventListener('dispose', () => disposals++);
  disposeScene(root);
  assert.equal(disposals, 1);
});

test('actual villa replaces 693 decorative meshes with seven batches', async () => {
  const {buildVilla} = await import('../villa.js');
  const oldDocument = globalThis.document;
  const fromScene = T.PMREMGenerator.prototype.fromScene;
  globalThis.document = {createElement: () => ({getContext: () => ({fillRect() {}})})};
  T.PMREMGenerator.prototype.fromScene = () => ({texture: new T.Texture(), dispose() {}});
  let legacyCleanup, optimizedCleanup;
  const legacy = new T.Group(), optimized = new T.Group();
  try {
    const renderer = {compile() {}, capabilities: {getMaxAnisotropy: () => 1}};
    legacyCleanup = buildVilla({model: legacy, scene: new T.Scene(), renderer});
    optimizedCleanup = buildVilla({model: optimized, scene: new T.Scene(), renderer, boxBatches: createBoxBatches()});
    const details = optimized.children.filter(mesh => ['Gevelstenen', 'Dakpannen'].includes(mesh.name));
    assert.equal(details.length, 7);
    assert.equal(details.reduce((sum, mesh) => sum + mesh.count, 0), 693);
    assert.equal(legacy.children.length - optimized.children.length, 686);
    const triangles = root => {
      let count = 0;
      root.traverse(mesh => {
        if (mesh.isMesh) count += (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3 *
          (mesh.isInstancedMesh ? mesh.count : 1);
      });
      return count;
    };
    assert.equal(triangles(legacy), triangles(optimized));
  } finally {
    legacyCleanup?.();
    optimizedCleanup?.();
    disposeScene(legacy);
    disposeScene(optimized);
    T.PMREMGenerator.prototype.fromScene = fromScene;
    globalThis.document = oldDocument;
  }
});
