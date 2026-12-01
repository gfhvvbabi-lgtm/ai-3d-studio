import test from 'node:test';
import assert from 'node:assert/strict';
import {createProjectLibrary, legacyKey, libraryKey} from '../engine/project-library.mjs';
import {parseModel} from '../engine/modeling.mjs';
const cube = {shape:'box',name:'Kubus',color:'#ffffff',position:[0,0,0],rotation:[0,0,0],scale:[1,1,1]};
function memory(data = []) {
  const values = new Map(data);
  return {getItem: key => values.get(key) ?? null, setItem(key, value) { values.set(key, value); }};
}

test('migrates legacy designs and keeps named projects independent on reload', () => {
  const legacy = JSON.stringify({version:1,objects:[cube]});
  const storage = memory([[legacyKey,legacy]]);
  const library = createProjectLibrary(storage,parseModel);
  const original = library.active().id;
  library.save([cube]);
  library.create('Drone');
  library.save([{...cube,name:'Rotor'}]);
  library.rename('Mijn drone');
  const drone = library.active();
  library.open(original);
  assert.equal(library.active().objects[0].name,'Kubus');
  library.create('Mijn drone kopie',drone.objects);
  library.save([]);
  library.open(drone.id);
  const reloaded = createProjectLibrary(storage,parseModel);
  assert.equal(reloaded.active().name,'Mijn drone');
  assert.equal(reloaded.active().objects[0].name,'Rotor');
  assert.equal(storage.getItem(legacyKey),legacy);
  reloaded.remove();
  assert.equal(reloaded.list().length,2);
});

test('failed writes and concurrent tabs preserve the stored library', () => {
  const storage = memory();
  const first = createProjectLibrary(storage,parseModel);
  first.save([cube]);
  const second = createProjectLibrary(storage,parseModel);
  second.rename('Ander tabblad');
  const stored = storage.getItem(libraryKey);
  assert.throws(() => first.create('Stale'), /ander tabblad/);
  assert.equal(storage.getItem(libraryKey),stored);
  storage.setItem = () => { throw new Error('Quota'); };
  assert.throws(() => second.create('Nieuw'),/Quota/);
  assert.equal(second.active().name,'Ander tabblad');
  assert.equal(second.list().length,1);
});
