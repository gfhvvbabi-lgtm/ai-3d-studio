import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {booleanMesh,booleanGeometry} from '../engine/booleans.mjs';
import {buildCharacter,characterParts,poseClip} from '../engine/character.mjs';
import {createModelMesh,parseModel} from '../engine/modeling.mjs';
import {disposeScene} from '../engine/resources.mjs';

test('Manifold cuts a hole with correct local-space transforms', async () => {
  const a=new T.Mesh(new T.BoxGeometry(2,2,2));
  a.position.x=2;
  const b=new T.Mesh(new T.BoxGeometry(0.7,0.7,4));
  b.position.x=2;
  const ray=new T.Raycaster(new T.Vector3(0,0,4),new T.Vector3(0,0,-1));
  for (const op of ['subtract','union','intersect']) {
    const data=await booleanMesh(a,b,op);
    const geometry=booleanGeometry(data);
    const mesh=new T.Mesh(geometry);
    assert.equal(ray.intersectObject(mesh).length===0,op==='subtract');
    geometry.dispose();mesh.material.dispose();
  }
  disposeScene(a);disposeScene(b);
});

test('user-editable character roles have usable pivots and export-friendly animation tracks', () => {
  const model=new T.Group();
  const objects=parseModel({version:1,objects:characterParts()});
  const clips=buildCharacter(model,objects,createModelMesh);
  assert.deepEqual(clips.map(clip=>clip.name),['Lopen','Rennen','Zwaaien']);
  model.updateMatrixWorld(true);
  const position=model.getObjectByName('Arm L').getWorldPosition(new T.Vector3());
  assert.deepEqual(position.toArray(),[-0.44,1.17,0]);
  const custom=poseClip(model,{armR:90},2);
  const mixer=new T.AnimationMixer(model);
  mixer.clipAction(custom).play();
  mixer.update(1);
  assert.ok(Math.abs(model.getObjectByName('Rig_armR').rotation.x - Math.PI/2)<1e-6);
  mixer.stopAllAction();
  disposeScene(model);
});
