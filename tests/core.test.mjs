import test from 'node:test';
import assert from 'node:assert/strict';
import {AdaptiveQuality, summarizeFrames} from '../engine/performance.mjs';
import {disposeScene} from '../engine/resources.mjs';
import {readLocalGlb} from '../engine/glb.mjs';

test('adaptive quality waits for sustained pressure and applies cooldown', () => {
  const quality = new AdaptiveQuality();
  const slow = {fps: 24, p95: 45};
  const fast = {fps: 60, p95: 17};
  assert.equal(quality.sample(slow), null);
  assert.equal(quality.sample(fast), null);
  assert.equal(quality.sample(slow), null);
  assert.equal(quality.sample(slow), 'low');
  for (let i = 0; i < 10; i++) assert.equal(quality.sample(fast), null);
  assert.equal(quality.sample(fast), 'medium');
});

test('frame stats use elapsed frame time and nearest-rank p95', () => {
  assert.deepEqual(summarizeFrames(Array(20).fill(20)), {fps: 50, p95: 20});
  assert.equal(summarizeFrames([...Array(19).fill(16), 100]).p95, 16);
});

test('project resources dispose once, including instances and skeletons', () => {
  let disposals = 0;
  const resource = () => ({dispose: () => disposals++});
  const texture = {...resource(), isTexture: true};
  const material = {...resource(), map: texture};
  const geometry = resource();
  const instance = {...resource(), isInstancedMesh: true, geometry, material};
  const skeleton = resource();
  disposeScene({traverse: cb => [instance, {geometry, material: [material], skeleton}].forEach(cb)});
  assert.equal(disposals, 5);
});

function glb(payload) {
  const json = new TextEncoder().encode(JSON.stringify(payload));
  const size = Math.ceil(json.length / 4) * 4;
  const bytes = new Uint8Array(20 + size);
  const view = new DataView(bytes.buffer);
  [0x46546c67, 2, bytes.length, size, 0x4e4f534a].forEach((value, i) => view.setUint32(i * 4, value, true));
  bytes.fill(32, 20);
  bytes.set(json, 20);
  return new Blob([bytes]);
}

test('GLB permits embedded resources and rejects external URLs and invalid headers', async () => {
  assert.ok(await readLocalGlb(glb({asset: {version: '2.0'}, images: [{uri: 'data:image/png;base64,abc'}]})));
  await assert.rejects(readLocalGlb(glb({images: [{uri: 'https://example.test/texture.png'}]})), /ingebed/);
  await assert.rejects(readLocalGlb(glb({buffers: [{uri: 'local.bin'}]})), /ingebed/);
  await assert.rejects(readLocalGlb(new Blob([new Uint8Array(24)])), /container/);
});
