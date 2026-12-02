import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {buildTreeFrog} from '../engine/tree-frog.mjs';
import {disposeScene} from '../engine/resources.mjs';

test('tree frog has sculpted skin, toes and exportable materials within budget',async()=>{
  const model=new T.Group();
  const frog=buildTreeFrog({model});
  assert.equal(frog.name,'Boomkikker');
  assert.equal(frog.children.length,7);
  const surface=model.getObjectByName('Organisch gevormde huid');
  assert.equal(surface.geometry.attributes.color.count,surface.geometry.attributes.position.count);
  assert.ok(surface.material.vertexColors);
  assert.ok(model.getObjectByName('Hechtkussentjes'));
  let triangles=0;
  model.traverse(object=>{
    if(object.isMesh)triangles+=(object.geometry.index?.count ?? object.geometry.attributes.position.count)/3;
  });
  assert.ok(triangles>=18000 && triangles<38000);
  globalThis.FileReader=class{
    async readAsArrayBuffer(blob){
      this.result=await blob.arrayBuffer();
      this.onloadend?.();
    }
  };
  const binary=await new GLTFExporter().parseAsync(model,{binary:true});
  const restored=await new GLTFLoader().parseAsync(binary,'');
  assert.ok(restored.scene.getObjectByName('Boomkikker'));
  assert.ok(restored.scene.getObjectByName('Organisch_gevormde_huid').geometry.attributes.color);
  console.log('Tree frog structure:',{triangles, glbBytes:binary.byteLength});
  disposeScene(model);
  disposeScene(restored.scene);
});
