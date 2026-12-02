import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildModeling, parseModel, instanceOffsets, modelMaterial} from '../engine/modeling.mjs';

test('modeling restores editable objects, applies transforms and supports undo/redo', () => {
  const elements = new Map(), storage = new Map();
  const element = id => {
    if (!elements.has(id)) elements.set(id, {replaceChildren(...options) { this.options = options; }});
    return elements.get(id);
  };
  element('#model-shape').value = 'box';
  element('#model-shape').selectedOptions = [{textContent: 'Kubus'}];
  globalThis.document = {getElementById: () => ({querySelector: element})};
  globalThis.localStorage = {getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value)};
  globalThis.Option = class { constructor(text, value) { this.text = text; this.value = value; } };
  const model = new T.Group();
  let workspace, focused;
  const options = {model, say(){}, refresh(){}, frame(mesh){ focused = mesh; }, isBusy: () => false,
    selectObject(mesh) { workspace.selected(mesh); }};
  workspace = buildModeling(options);
  workspace.render();
  element('#model-add').onclick();
  assert.equal(model.children.length, 1);
  for (const [field, values] of Object.entries({position: [2, 1, 0], rotation: [0, 90, 0], scale: [2, 1, 1]})) {
    [...'xyz'].forEach((axis, i) => { element('#model-' + field + '-' + axis).valueAsNumber = values[i]; });
  }
  element('#model-face').value = '2';
  element('#model-face-depth').valueAsNumber = 1.25;
  element('#model-face-base').valueAsNumber = 0.8;
  element('#model-face-cap').valueAsNumber = 0.4;
  element('#model-extrude').onclick();
  const extended = model.children[0].geometry;
  extended.computeBoundingBox();
  assert.equal(extended.boundingBox.max.y, 1.75);
  const position = extended.attributes.position;
  const cap = Array.from({length:position.count}, (_, i) => i).filter(i => position.getY(i) === 1.75);
  assert.ok(cap.every(i => Math.abs(position.getX(i)) < 0.21));
  assert.equal([...storage.values()].map(JSON.parse)[0].projects[0].objects[0].capWidths[2], 0.4);
  assert.equal([...storage.values()].map(JSON.parse)[0].projects[0].objects[0].extrusions[2], 1.25);
  element('#model-undo').onclick();
  assert.equal(model.children[0].geometry.type, 'BoxGeometry');
  workspace.selected(model.children[0]);
  for (const [field, values] of Object.entries({position: [2, 1, 0], rotation: [0, 90, 0], scale: [2, 1, 1]})) {
    [...'xyz'].forEach((axis, i) => { element('#model-' + field + '-' + axis).valueAsNumber = values[i]; });
  }
  element('#model-bevel').valueAsNumber = 0.1;
  element('#model-array').valueAsNumber = 4;
  element('#model-axis').value = 'z';
  element('#model-flat').checked = true;
  element('#model-wireframe').checked = true;
  element('#model-spacing').valueAsNumber = 2;
  element('#model-apply').onclick();
  assert.equal(model.children[0].count, 4);
  const instance = new T.Matrix4();
  model.children[0].getMatrixAt(3, instance);
  assert.equal(instance.elements[14], 6);
  assert.equal(model.children[0].material.flatShading, true);
  assert.equal(model.children[0].material.wireframe, true);
  assert.equal(model.children[0].position.x, 2);
  assert.equal(model.children[0].rotation.y, Math.PI / 2);
  model.children[0].position.x = 2.5;
  workspace.commitTransform(model.children[0]);
  assert.equal(model.children[0].position.x, 2.5);
  element('#model-undo').onclick();
  assert.equal(model.children[0].position.x, 2);
  element('#model-redo').onclick();
  workspace.selected(model.children[0]);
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
  assert.equal(model.children[0].count, 4);
  assert.equal(model.children[1].position.x, 3.5);
  element('#model-template').value = 'stairs';
  element('#model-add-template').onclick();
  assert.equal(model.children.length, 7);
  element('#model-preset').value = 'gold';
  element('#model-use-preset').onclick();
  assert.equal(model.children[2].material.metalness, 0.86);
  element('#model-undo').onclick();
  assert.equal(model.children[2].material.metalness, 0);
  element('#model-undo').onclick();
  assert.equal(model.children.length, 2);
  element('#model-search').value = 'kopie';
  element('#model-search').oninput();
  assert.equal(element('#model-search-results').options.length, 2);
  element('#model-search-results').value = '1';
  element('#model-search-results').onchange();
  element('#model-focus').onclick();
  assert.equal(focused, model.children[1]);
  element('#model-reset-transform').onclick();
  assert.deepEqual(model.children[1].position.toArray(), [0,0,0]);
  element('#model-template').value = 'drone';
  element('#model-add-template').onclick();
  assert.equal(model.children.length, 34);
  assert.equal(model.children.filter(mesh => mesh.name.startsWith('Rotorring')).length, 4);
  const rotor = model.children.find(mesh => mesh.name.startsWith('Rotorring'));
  assert.equal(rotor.rotation.x, Math.PI / 2);
  const savedDrone = JSON.parse([...storage.values()][0]).projects[0];
  assert.equal(parseModel({version:1, objects:savedDrone.objects}).length, 34);
  element('#model-undo').onclick();
  assert.equal(model.children.length, 2);
  assert.throws(() => parseModel({version: 1, objects: [{shape: 'constructor'}]}), /Ongeldig/);
  workspace.cleanup();
});

test('rounded cube geometry and bounded modifiers preserve the editable project format', async () => {
  const {buildModelGeometry} = await import('../engine/modeling.mjs');
  const box = {shape: 'box', name: 'Krat', color: '#548acc', position: [0,0,0],
    rotation: [0,0,0], scale: [1,1,1], bevel: 0.1, array: 4, spacing: 2};
  assert.deepEqual(parseModel({version: 1, objects: [box]})[0], box);
  const rounded = buildModelGeometry(box);
  assert.ok(rounded.attributes.position.count > 24);
  rounded.dispose();
  for (const change of [{bevel: 0.5}, {array: 21}, {spacing: 0}, {shape: 'sphere'}]) {
    assert.throws(() => parseModel({version: 1, objects: [{...box, ...change}]}), /Ongeldig/);
  }
});

test('symmetric arrays share the center and PBR values survive serialization', () => {
  const values = {array: 4, spacing: 2, mirror: true, metalness: 0.8, roughness: 0.3, opacity: 0.5};
  assert.deepEqual(instanceOffsets(values), [0, 2, -2, 4, -4, 6, -6]);
  const material = modelMaterial({...values, color: '#ffffff'});
  assert.equal(material.metalness, 0.8);
  assert.equal(material.roughness, 0.3);
  assert.equal(material.opacity, 0.5);
  assert.equal(material.transparent, true);
  material.dispose();
});

test('extruded cube cap is raycastable and maps back to the source face', async () => {
  const {buildModelGeometry} = await import('../engine/modeling.mjs');
  const geometry = buildModelGeometry({shape:'box', extrusions:[0,0,2,0,0,0]});
  const material = new T.MeshStandardMaterial();
  const mesh = new T.Mesh(geometry, material);
  const ray = new T.Raycaster(new T.Vector3(0, 5, 0), new T.Vector3(0, -1, 0));
  const [hit] = ray.intersectObject(mesh);
  assert.equal(hit.point.y, 2.5);
  assert.equal(geometry.userData.editFaces[hit.faceIndex], 2);
  assert.equal(geometry.attributes.position.count, 84);
  geometry.dispose();
  material.dispose();
});

test('four added primitives generate usable geometry', async () => {
  const {buildModelGeometry} = await import('../engine/modeling.mjs');
  for (const shape of ['plane','capsule','tetrahedron','octahedron']) {
    const geometry = buildModelGeometry({shape});
    assert.ok(geometry.attributes.position.count >= 4);
    assert.ok(geometry.attributes.normal.count >= 4);
    geometry.dispose();
  }
});
