import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {buildHeritageLantern} from '../engine/heritage-lantern.mjs';
import {disposeScene} from '../engine/resources.mjs';

test('reference lantern has a 3D cage, continuous curl and exportable light',async()=>{
  const model=new T.Group();
  const controller=buildHeritageLantern({model});
  const cage=model.getObjectByName('Zes glasvlakken');
  const outline=new T.Box3().setFromObject(model);
  assert.equal(cage.geometry.index.count,36);
  assert.ok(outline.max.y>4.2 && outline.min.y>=0);
  assert.ok(outline.max.z-outline.min.z>0.5);
  assert.ok(model.getObjectByName('Doorlopende taps toelopende krul'));
  const light=model.getObjectByName('Warm licht');
  controller.setLit(false);
  assert.equal(light.visible,false);
  assert.equal(cage.material.emissiveIntensity,0);
  controller.setLit(true);
  globalThis.FileReader=class{
    async readAsArrayBuffer(blob){
      this.result=await blob.arrayBuffer();
      this.onloadend?.();
    }
  };
  const binary=await new GLTFExporter().parseAsync(model,{binary:true});
  const restored=await new GLTFLoader().parseAsync(binary,'');
  assert.equal(restored.scene.getObjectByName('Warm_licht').isPointLight,true);
  assert.ok(restored.scene.getObjectByName('Lantaarn'));
  disposeScene(model);
  disposeScene(restored.scene);
});
