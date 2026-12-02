import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {BenchmarkRun, buildBenchmark} from '../engine/benchmark.mjs';
import {disposeScene} from '../engine/resources.mjs';

for (const mode of ['mesh', 'instanced', 'merged', 'lod']) {
  test(mode + ' preserves the requested triangle budget before LOD', () => {
    const root = new T.Group();
    const scene = buildBenchmark(root, 10000, mode);
    const triangles = () => {
      let count = 0;
      root.traverse(object => {
        if (object.isMesh) count += object.geometry.index.count / 3 * (object.count ?? 1);
      });
      return count;
    };
    assert.equal(triangles(), scene.count * 48);
    assert.ok(triangles() >= 10000 && triangles() < 10048);
    if (mode === 'lod') {
      scene.update({position: new T.Vector3(500, 0, 0)});
      assert.equal(triangles(), scene.count * 12);
      scene.update({position: new T.Vector3()});
      assert.equal(triangles(), scene.count * 48);
    }
    scene.cleanup();
    disposeScene(root);
  });
}

test('benchmark warms up, measures and stops on sustained slow frames', () => {
  const run = new BenchmarkRun();
  assert.equal(run.push(0, 16), null);
  assert.equal(run.push(1000, 130), null);
  assert.equal(run.push(1130, 130), null);
  assert.equal(run.push(1260, 130), null);
  assert.equal(run.push(1390, 130).stopped, true);
});

test('benchmark completes a healthy sample window', () => {
  const run = new BenchmarkRun();
  let result;
  for (let t = 0; t < 5000 && !result; t += 20) result = run.push(t, 20);
  assert.deepEqual(result, {fps: 50, p95: 20, stopped: false});
});

test('benchmark report retains twenty independent samples with their configuration', async () => {
  const {BenchmarkReport} = await import('../engine/benchmark-report.mjs');
  const report = new BenchmarkReport();
  const run = {quality: 'medium', fps: 30, stopped: false};
  report.add(run);
  run.fps = 60;
  assert.equal(report.toJSON().runs[0].fps, 30);
  for (let i = 0; i < 21; i++) report.add({fps: i, stopped: i === 20});
  const payload = JSON.parse(JSON.stringify(report));
  assert.equal(payload.schemaVersion, 1);
  assert.equal(payload.runs.length, 20);
  assert.deepEqual(payload.runs.at(-1), {fps: 20, stopped: true});
});
