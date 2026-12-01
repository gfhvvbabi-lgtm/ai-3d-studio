import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3, Vector3} from 'three';
import {buildProp, levelProps, validProp} from '../engine/level-props.mjs';
import {createProjectLibrary, legacyKey} from '../engine/project-library.mjs';
import {parseModel} from '../engine/modeling.mjs';
import {disposeScene} from '../engine/resources.mjs';

const part = {shape:'box',name:'Kubus',color:'#ffffff',position:[10,5,-3],rotation:[0,0,0],scale:[10,5,4]};
test('level snapshot stays independent and generated scenery fits a rotated tile', () => {
  const values = new Map([[legacyKey,JSON.stringify({version:1,objects:[part]})]]);
  const storage = {getItem: key => values.get(key) ?? null, setItem: (key,value) => values.set(key,value)};
  const props = levelProps(storage);
  const asset = props.snapshot(props.list()[0].id);
  const library = createProjectLibrary(storage,parseModel);
  library.save([{...part,name:'Nieuw'}]);
  assert.equal(asset.objects[0].name,'Kubus');
  const item = {asset, solid:true, x:2, z:-1, turn:1};
  assert.ok(validProp(item));
  assert.equal(validProp({...item,asset:{...asset,objects:[]}}),false);
  const scene = buildProp(item);
  const bounds = new Box3().setFromObject(scene);
  const center = bounds.getCenter(new Vector3());
  const size = bounds.getSize(new Vector3());
  assert.ok(Math.abs(center.x - 2) < 1e-8 && Math.abs(center.z + 1) < 1e-8);
  assert.ok(size.x <= 0.900001 && size.z <= 0.900001);
  assert.ok(bounds.min.y > 0);
  disposeScene(scene);
});
