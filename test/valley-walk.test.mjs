import assert from 'node:assert/strict';
import * as T from 'three';
import { buildTropicalWorld } from '../tropical-world.js';
import { makeWalkMap, WALK_RADIUS } from '../valley-walk.mjs';
import { villagers, validatePatrol } from '../valley-npcs.mjs';
import { sites } from '../valley-skills.mjs';

const world = new T.Group();
buildTropicalWorld(world);
const map = makeWalkMap(world);
const originX = -77, originZ = -54, cellsPerMeter = 5, width = 771;
const key = (x,z) => Math.round((z-originZ)*cellsPerMeter)*width+Math.round((x-originX)*cellsPerMeter);
const start = key(-2,7);
const visited = new Set([start]);
const queue = [start];
const step = 1/cellsPerMeter;
for(let i=0;i<queue.length;i++) {
  const k=queue[i];
  const x=k%width/cellsPerMeter+originX,z=Math.floor(k/width)/cellsPerMeter+originZ;
  const y=map.ground(x,z);
  for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]) {
    const next=key(x+dx,z+dz);
    if(visited.has(next)||!map.canWalk(x+dx,z+dz,y))continue;
    visited.add(next);
    queue.push(next);
  }
}
for(const [name,x,z] of [
  ['boogbrug',22,2],['zuidbrug',4.4,26],['boerderijpad',-48,28],['koeienpoort',-40.9,33.2],
  ['koperterras',-60.5,-40],['goud- en zilverterras',-31,-48.3],
  ['vissteiger',37,-5.1],['watervaluitzicht',53,-27],['ruïne',58,40],
]) {
  assert(visited.has(key(x,z)), name+' is bereikbaar vanaf het markteiland');
}
for(const [x,z] of [[-42,26.8],[-46.3,30],[-37.7,30],[-42,33.2]]) {
  assert(map.blocked(x,z,WALK_RADIUS),'koeienhek blokkeert '+[x,z]);
}
assert(!map.blocked(-40.9,33.2,WALK_RADIUS),'open poort heeft vrije doorgang');
assert(map.blocked(-64,-10,WALK_RADIUS),'mijnkar blokkeert looproute');
assert(!map.canWalk(51,-5,1.2),'vijver blijft onbegaanbaar');
console.log('Looproutes, hekwerk, poort, mijnkar en water gecontroleerd');
let dockX=31.3;
for(let i=0;i<110;i++){
  const nextX=dockX+.05;
  assert(map.canWalk(nextX,-5,map.ground(dockX,-5)),'shore-to-deck step at '+nextX);
  dockX=nextX;
}

for(const {points} of villagers) {
  assert.deepEqual(validatePatrol(points,map),points);
  assert.deepEqual(validatePatrol(points.slice().reverse(),map),points.slice().reverse());
}
console.log('Looproutes van alle valleikabouters gecontroleerd in beide richtingen');

for(const site of sites) {
  const close=Array.from(visited).some(k=>{
    const x=k%width/cellsPerMeter+originX,z=Math.floor(k/width)/cellsPerMeter+originZ;
    return Math.hypot(site.x-x,site.z-z)<1.6&&Math.abs(map.ground(x,z)-map.ground(site.x,site.z))<.7;
  });
  assert(close,site.id+' is bereikbaar');
}
