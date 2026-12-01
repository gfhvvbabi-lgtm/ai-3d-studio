import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildModeling, parseModel} from '../engine/modeling.mjs';

test('modeling restores editable objects, applies transforms and supports undo/redo', () => {
  const elements = new Map(), storage = new Map();
  const element = id => {
    if (!elements.has(id)) elements.set(id, {});
    return elements.get(id);
  };
  element('#model-shape').value = 'box';
  element('#model-shape').selectedOptions = [{textContent: 'Kubus'}];
  globalThis.document = {getElementById: () => ({querySelector: element})};
  globalThis.localStorage = {getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value)};
  const model = new T.Group();
  let workspace;
  const options = {model, say(){}, refresh(){}, frame(){}, isBusy: () => false,
    selectObject(mesh) { workspace.selected(mesh); }};
  workspace = buildModeling(options);
  workspace.render();
  element('#model-add').onclick();
  assert.equal(model.children.length, 1);
  for (const [field, values] of Object.entries({position: [2, 1, 0], rotation: [0, 90, 0], scale: [2, 1, 1]})) {
    [...'xyz'].forEach((axis, i) => { element('#model-' + field + '-' + axis).valueAsNumber = values[i]; });
  }
  element('#model-apply').onclick();
  assert.equal(model.children[0].position.x, 2);
  assert.equal(model.children[0].rotation.y, Math.PI / 2);
  element('#model-duplicate').onclick();
  assert.equal(model.children.length, 2);
  element('#model-undo').onclick();
  assert.equal(model.children.length, 1);
  element('#model-redo').onclick();
  assert.equal(model.children.length, 2);
  workspace.cleanup();
  workspace = buildModeling(options);
  workspace.render();
  assert.equal(model.children[0].scale.x, 2);
  assert.equal(model.children[1].position.x, 3);
  assert.throws(() => parseModel({version: 1, objects: [{shape: 'constructor'}]}), /Ongeldig/);
  workspace.cleanup();
});
