import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {buildHyperGT} from '../engine/hyper-gt.mjs';
import {disposeScene} from '../engine/resources.mjs';

test('Hyper GT has named sections, shared wheel geometry and exportable clips', async () => {
  const model = new T.Group();
  const clips = buildHyperGT({model});
  for (const name of ['Body','Cabin','Rear wing / diffuser','Lights','Wheel FL','Wheel FR','Wheel RL','Wheel RR']) {
    assert.ok(model.getObjectByName(name),name);
  }
  assert.equal(model.getObjectByName('Wheel rotor FL').children[0].geometry,
    model.getObjectByName('Wheel rotor RR').children[0].geometry);
  let triangles=0, meshes=0;
  model.traverse(object=>{
    if(!object.isMesh)return;
    meshes++;
    triangles+=(object.geometry.index?.count ?? object.geometry.attributes.position.count)/3;
  });
  assert.ok(meshes < 100);
  assert.ok(triangles > 10000 && triangles < 30000);
  const mixer=new T.AnimationMixer(model);
  mixer.clipAction(clips[0]).play();
  mixer.update(0.375);
  assert.ok(Math.abs(model.getObjectByName('Wheel rotor FL').rotation.x + Math.PI/2) < 0.001);
  mixer.stopAllAction();
  globalThis.FileReader = class {
    async readAsArrayBuffer(blob) {
      this.result=await blob.arrayBuffer();
      this.onloadend?.();
    }
  };
  const binary=await new GLTFExporter().parseAsync(model,{binary:true,animations:clips});
  const restored=await new GLTFLoader().parseAsync(binary,'');
  assert.deepEqual(restored.animations.map(clip=>clip.name),['Wielrotatie','Stuurbeweging']);
  assert.deepEqual(restored.animations.map(clip=>clip.tracks.length),[4,2]);
  assert.ok(restored.scene.getObjectByName('Wheel_FL'));
  console.log('Hyper GT geometry:', {triangles,meshes,glbBytes:binary.byteLength});
  disposeScene(model);
  disposeScene(restored.scene);
});
