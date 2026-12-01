import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {buildCrossedArmsCharacter} from '../engine/crossed-arms-character.mjs';
import {disposeScene} from '../engine/resources.mjs';

test('posed character keeps the facial colors, named parts and GLB geometry',async()=>{
  const model=new T.Group();
  const character=buildCrossedArmsCharacter({model});
  assert.equal(character.name,'Personage');
  for(const name of ['Hoofd met wangblos','Gekruiste armen','Hoge paardenstaart','Ogen en uitdrukking','Kleding']){
    assert.ok(model.getObjectByName(name),name);
  }
  const face=model.getObjectByName('Hoofd met wangblos');
  assert.equal(face.geometry.attributes.color.count,face.geometry.attributes.position.count);
  const bounds=new T.Box3().setFromObject(model);
  assert.ok(bounds.max.y>3.2 && bounds.max.y<3.7);
  let faces=0;
  model.traverse(object=>{
    if(object.isMesh)faces+=(object.geometry.index?.count ?? object.geometry.attributes.position.count)/3;
  });
  assert.ok(faces>20000 && faces<65000);
  globalThis.FileReader=class{
    async readAsArrayBuffer(blob){
      this.result=await blob.arrayBuffer();
      this.onloadend?.();
    }
  };
  const binary=await new GLTFExporter().parseAsync(model,{binary:true});
  const restored=await new GLTFLoader().parseAsync(binary,'');
  assert.ok(restored.scene.getObjectByName('Hoofd_met_wangblos').geometry.attributes.color);
  assert.ok(restored.scene.getObjectByName('Hoge_paardenstaart'));
  console.log('Posed character structure:',{triangles:faces, glbBytes:binary.byteLength});
  disposeScene(model);
  disposeScene(restored.scene);
});
