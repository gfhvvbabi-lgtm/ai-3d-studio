import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultRules,validRules,loss,buildAvatar} from '../engine/game-rules.mjs';
test('validates settings and counts down finite lives',()=>{
  assert.equal(validRules(defaultRules),true);
  assert.equal(validRules({...defaultRules,lives:-1}),false);
  assert.equal(validRules({...defaultRules,speed:8}),false);
  assert.equal(validRules({...defaultRules,avatar:'custom'}),false);
  assert.deepEqual(loss(0,24),{hits:25,remaining:null,finished:false});
  assert.deepEqual(loss(3,2),{hits:3,remaining:0,finished:true});
});
test('robot avatar faces travel and animates its limbs',()=>{
  const avatar=buildAvatar({...defaultRules,avatar:'robot'});
  const arm=avatar.root.getObjectByName('Rig_armR');
  avatar.update(0.3,1,0);
  assert.equal(avatar.root.rotation.y,Math.PI/2);
  assert.notEqual(arm.rotation.x,0);
  avatar.update(0,0,0);
  assert.ok(Math.abs(arm.rotation.x)<1e-8);
  avatar.cleanup();
});
