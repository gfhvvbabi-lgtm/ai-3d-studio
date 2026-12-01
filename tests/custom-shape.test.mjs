import test from 'node:test';
import assert from 'node:assert/strict';
import {outlineGeometry, validOutline} from '../engine/custom-shape.mjs';
import {parseModel} from '../engine/modeling.mjs';
import {buildProp} from '../engine/level-props.mjs';
import {disposeScene} from '../engine/resources.mjs';

const outline = [[-2,-1],[2,-1],[2,1],[0,0],[-2,1]];
const object = {shape:'custom', name:'Eigen prop', color:'#ffffff', outline, depth:0.6,
  position:[0,0,0], scale:[1,1,1], rotation:[0,0,0]};

test('a concave editable shape creates thickness and can be placed in a level', () => {
  assert.ok(validOutline(outline,0.6));
  assert.deepEqual(parseModel({version:1,objects:[object]}),[object]);
  const geometry = outlineGeometry(outline,0.6);
  geometry.computeBoundingBox();
  assert.ok(Math.abs(geometry.boundingBox.max.z - 0.3) < 1e-6);
  assert.ok(Math.abs(geometry.boundingBox.min.z + 0.3) < 1e-6);
  geometry.dispose();
  const prop = buildProp({asset:{name:'Eigen vorm',objects:[object]},solid:true,turn:0,x:2,z:3});
  assert.equal(prop.children[0].children[0].geometry.type,'ExtrudeGeometry');
  disposeScene(prop);
});

test('rejects crossed, degenerate, out-of-bounds and duplicate point outlines', () => {
  assert.equal(validOutline([[0,0],[1,1],[0,1],[1,0]],1),false);
  assert.equal(validOutline([[0,0],[1,0],[2,0]],1),false);
  assert.equal(validOutline([[0,0],[5,0],[0,1]],1),false);
  assert.equal(validOutline([[0,0],[1,0],[1,0],[0,1]],1),false);
  assert.equal(validOutline(outline,0),false);
});
