import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {buildGoldenDuck} from '../engine/golden-duck.mjs';
import {disposeScene} from '../engine/resources.mjs';

test('sculpted duck exports a playable animation and stays inside its triangle budget',async()=>{
  const model=new T.Group();
  const clips=buildGoldenDuck({model});
  for(const name of ['Kop','Snavel','Vleugel links','Vleugel rechts','Staartveren','Zwemvliezen','Sokkel']) {
    assert.ok(model.getObjectByName(name),name);
  }
  let triangles=0;
  model.traverse(object=>{
    if(object.isMesh)triangles+=(object.geometry.index?.count ?? object.geometry.attributes.position.count)/3;
  });
  assert.ok(triangles>=10000 && triangles<30000);
  const mixer=new T.AnimationMixer(model);
  mixer.clipAction(clips[0]).play();
  mixer.update(0.55);
  assert.ok(Math.abs(model.getObjectByName('Kop').rotation.y+0.18)<1e-5);
  mixer.stopAllAction();
  globalThis.FileReader=class{
    async readAsArrayBuffer(blob){
      this.result=await blob.arrayBuffer();
      this.onloadend?.();
    }
  };
  const binary=await new GLTFExporter().parseAsync(model,{binary:true,animations:clips});
  const restored=await new GLTFLoader().parseAsync(binary,'');
  assert.equal(restored.animations[0].name,'Nieuwsgierig kijken');
  assert.equal(restored.animations[0].tracks.length,2);
  console.log('Golden duck structure:', {triangles, glbBytes:binary.byteLength});
  disposeScene(model);
  disposeScene(restored.scene);
});
