import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildPhysicsLab} from '../engine/physics-lab.mjs';
import {loadFastPicking,prepareMeshPicking} from '../engine/fast-picking.mjs';
import {disposeScene} from '../engine/resources.mjs';

test('Rapier advances gravity and resolves contacts with a fixed floor', async()=>{
  const ui=new Map();
  globalThis.document={getElementById(id){
    if(!ui.has(id))ui.set(id,{value:'9.81'});
    return ui.get(id);
  }};
  const model=new T.Group();
  const status=[];
  const lab=buildPhysicsLab({model,say:message=>status.push(message),refresh(){}});
  await lab.ready;
  assert.match(status.at(-1),/klaar/);
  const crate=model.getObjectByName('Krat 1');
  for(let i=0;i<180;i++)lab.tick(1/60);
  assert.ok(crate.position.y > 0.3);
  ui.get('physics-drop').onclick();
  const ball=model.getObjectByName('Bal 7');
  assert.equal(ball.position.y,3);
  for(let i=0;i<24;i++)lab.tick(1/60);
  assert.ok(ball.position.y < 2.5);
  ui.get('physics-pause').onclick();
  const height=ball.position.y;
  lab.tick(1/30);
  assert.equal(ball.position.y,height);
  ui.get('physics-reset').onclick();
  assert.equal(model.getObjectByName('Bal 7'),undefined);
  lab.cleanup();
  disposeScene(model);
});

test('BVH preserves visible hit distance and source triangle index',async()=>{
  await loadFastPicking();
  const root=new T.Group();
  const object=new T.Mesh(new T.SphereGeometry(1,64,32),new T.MeshStandardMaterial());
  root.add(object);
  const ray=new T.Raycaster(new T.Vector3(0.13,0.27,3),new T.Vector3(0,0,-1));
  const baseline=ray.intersectObject(object)[0];
  prepareMeshPicking(root);
  assert.ok(object.geometry.boundsTree);
  const optimized=ray.intersectObject(object)[0];
  assert.ok(Math.abs(optimized.distance-baseline.distance)<1e-8);
  assert.equal(optimized.faceIndex,baseline.faceIndex);
  disposeScene(root);
  assert.equal(object.geometry.boundsTree,null);
});
