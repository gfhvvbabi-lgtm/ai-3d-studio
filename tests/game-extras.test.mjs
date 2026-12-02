import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeLevel,encodeLevel,validateEvents,matchingEvents,gameEffects} from '../engine/game-extras.mjs';

test('share token round-trips the entire level and rejects invalid input',async()=>{
  const level={version:1,items:[{kind:'coin',x:0,z:0,turn:0}],events:[
    {event:'coin',condition:'noHit',action:'message',value:'Méér punten ✨'},
  ]};
  const token=await encodeLevel(level);
  assert.match(token,/^[A-Za-z0-9_-]+$/);
  assert.deepEqual(await decodeLevel(token),level);
  await assert.rejects(decodeLevel('abc!'),/Ongeldige/);
  await assert.rejects(encodeLevel({data:'x'.repeat(800001)}),/te groot/);
});

test('rule matching checks conditions and effect sprites return to the pool',()=>{
  const rules=[{event:'coin',condition:'noHit',action:'score',value:50},
    {event:'coin',condition:'allCoins',action:'gate',value:0}];
  assert.ok(validateEvents(rules));
  assert.equal(validateEvents([{...rules[0],value:0}]),false);
  assert.deepEqual(matchingEvents(rules,'coin',{hits:0,allCoins:false}),[rules[0]]);
  assert.deepEqual(matchingEvents(rules,'coin',{hits:1,allCoins:true}),[rules[1]]);
  const effects=gameEffects();
  effects.emit('coin',0,0,true);
  assert.equal(effects.root.children.filter(sprite=>sprite.visible).length,6);
  effects.tick(0.7);
  assert.equal(effects.root.children.filter(sprite=>sprite.visible).length,0);
  effects.dispose();
});
