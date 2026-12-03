import * as T from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

import { addValleyGrass, paintValleyGrass, prepareValleyGrass } from './tropical-grass.js?v=hd1';
import { addValleyShrubs, prepareValleyShrubs } from './tropical-shrubs.js';
import { prepareValleySurfaces, surfaceUV, valleySurface } from './tropical-surfaces.js';
import { addValleyLanterns } from './tropical-lanterns.js';
export async function prepareValleyDetails(){
  await Promise.all([prepareValleyGrass(),prepareValleyShrubs(),prepareValleySurfaces()]);
}
import { buildOak } from './preview/engine/oak.mjs';
import { animateFarmAnimal, animatePondFrog, WORLD_LOOP } from './tropical-motion.js';

const palette = {
  stone: 0x77766b, lightStone: 0xa39a81, dark: 0x353c3a, dirt: 0xcaa565,
  cobble: 0xc4b698, timber: 0x724728, plank: 0xa77745, straw: 0xc69b53,
  clay: 0xb95837, clayLight: 0xce693c, plaster: 0xe7c69a, red: 0x9e3e32,
  leaf: 0x42762a, lime: 0x829e32, fern: 0x2d6839, jungle: 0x285e31,
  orange: 0xf6a02c, purple: 0xbb55ce, pink: 0xe75c53, cream: 0xf4daad,
  copper: 0xc37a49, coal: 0x475159, iron: 0x505751, crystal: 0x38d8e6,
  foam: 0xc2ffff, glow: 0xffc054,
};
const midpoint = (a, b) => (a + b) / 2;
const up = new T.Vector3(0, 1, 0);
const pond = [51, -5];
const copperAscent=[[-66,-13,1.3],[-66,-17.35,3.2],[-66,-19.6,3.2],[-65.8,-22,5.2],
  [-61.5,-25.5,5.2],[-61.5,-29,7.2],[-61,-31.2,7.2],[-61,-35.1,9.2],[-60.5,-40,9.2]];
const preciousAscent=[[-33,-23,1.3],[-32,-25.5,1.3],[-30.65,-30.35,4],[-29.5,-32,4],
  [-28.49,-36.08,6.4],[-29,-40.2,6.4],[-29.38,-44.65,8.5],[-31,-48.3,8.5]];
const mineCorridors=[copperAscent,preciousAscent];
const waterline = 0;
const clamp = T.MathUtils.clamp;
const ellipse = (x, z, cx, cz, rx, rz) => Math.hypot((x-cx)/rx, (z-cz)/rz);
const ring = (x, z) => (ellipse(x,z,-6,-2,25,26)-1)*25 +
  Math.sin(z*.29)*.85 + Math.sin(x*.48+z*.22)*.65;
const cascadeRoute = [[66,-51],[58,-41],[50,-36],[39,-31],[27,-26],[19,-22]];
const outlet = [[23,17],[34,23],[50,22],[64,27],[73,39],[77,53]];
function distance(x,z,points) {
  let nearest = Infinity;
  for (let i=1;i<points.length;i++) {
    const [a,b]=points[i-1], [c,d]=points[i];
    const s=clamp(((x-a)*(c-a)+(z-b)*(d-b))/((c-a)**2+(d-b)**2),0,1);
    nearest=Math.min(nearest,Math.hypot(x-a-s*(c-a),z-b-s*(d-b)));
  }
  return nearest;
}
const ripple = (x,z) => Math.sin(x*.52+z*.31)*Math.cos(z*.44-x*.18);
function shore(x,z) {
  return Math.min(Math.abs(ring(x,z)-4.5)-5, distance(x,z,cascadeRoute)-4.6,
    distance(x,z,outlet)-5.8, (ellipse(x,z,...pond,18,14)-1)*14);
}
function swamp(x,z) {
  return z>24 && x>10 && ellipse(x,z,44,40,36,23)<1;
}
function elevation(x,z) {
  const edge=shore(x,z);
  if(edge<0) return Math.max(-2.2,edge*.65)+ripple(x,z)*.13;
  let y=.15+1.05*Math.min(edge/1.6,1);
  if(swamp(x,z)) {
    const dry=1-T.MathUtils.smoothstep(ellipse(x,z,58,39,13,12),.55,1.15);
    y=-.34+Math.max(0,ripple(x,z)+.15)*1.12+dry*2.7;
  }
  if(z<-31 && x>28) y+=Math.max(0,(-z-31)*.34)*(1-Math.exp(-edge*.24));
  return y+ripple(x,z)*.17;
}
const pathToMine = [[-49,13],[-49,5],[-47,-6],[-45,-12],[-44,-18],[-40,-20],[-36.5,-21.5],[-33,-23]];
const farmPath = [[-49,13],[-48,22],[-48,35],[-47,43],[-39,43.5],[-25,42.5],[-11,38]];
const eastPath = [[17,2],[23,2],[30,2],[32.4,2],[31.4,-3],[31.55,-5],[33.5,-8],[36,-11],[40,-16],[52,-20],[65,-16],[70,-8],[69,4],[62,10],[51,11],[41,9],[33,2]];
const farmLanes=[
  [[-49,24],[-46,24],[-42,24],[-37,24],[-32,24]],
  [[-48,34],[-46,33.77],[-42.5,33.77],[-38,33.77],[-33,33.77],[-28,33.77]],
];
const waterfallPath=[[52,-20],[52,-23],[53,-27]];
const fishingDeck=[[31.85,-5,.93],[33.15,-5,.99],[35.8,-4.96,.98],
  [39,-5.27,.83],[42,-5.56,.86],[44.8,-5.80,1.13]];
const solidParts=[
  [/^Omheining/,/timber|plank|lightStone/],
  [/^Dorpsmoestuin|^Moestuin/,/^timber$/],
  [/^Erf met/,/straw|stone/],
  [/^Omheining|^Boomgaard|^Rivierkeien|^Hoge rotswand|^Verweerde zuilen|^Mangrovewortels/,/timber|stone|lightStone|dark/],
  [/^Marktkraam|^Mijnkar|^Laadplaats/,/timber|plank|iron/],
  [/brug/,/^(stone|lightStone)$/],
  [/^Doorlopende toegangstrap/,/^plank$/],
  [/^Vissershut|^Houten vissersboot/,/timber|plank/],
  [/^Blootliggende ertsaders|^Bereikbare goud- en zilveraders/,/copper|coal|stone/],
];


export function buildTropicalWorld(model) {
  const animationTracks=[];
  let seed=342087;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const spread=(n)=>(rand()-.5)*n;
  model.userData.tropicalWorld=true;
  const materials=new Map();
  function material(key) {
    if(!materials.has(key)) {
      const color=palette[key] ?? key;
      const luminous=key==='glow'||key==='crystal';
      materials.set(key,new T.MeshStandardMaterial({name:typeof key==='string'?key:'Terrein',
        ...valleySurface(key),color,roughness:.88,emissive:luminous?color:0,emissiveIntensity:luminous?.55:0}));
    }
    return materials.get(key);
  }
  function area(name) {
    const node=new T.Group();
    node.name=name;
    node.userData.worldArea=true;
    model.add(node);
    return node;
  }
  function mesh(parent,g,m,name) {
    const object=new T.Mesh(g,m);
    object.name=name;
    object.receiveShadow=true;
    parent.add(object);
    return object;
  }
  const boxGeo=new T.BoxGeometry();
  const rockGeo=new T.IcosahedronGeometry(1,0);
  const softGeo=new T.IcosahedronGeometry(1,1);
  const poleGeo=new T.CylinderGeometry(.68,1,1,7);
  const coneGeo=new T.ConeGeometry(1,1,6);
  const diskGeo=new T.CylinderGeometry(1,1,1,48);
  const leafGeo=new T.BufferGeometry();
  leafGeo.setAttribute('position',new T.Float32BufferAttribute([
    0,0,0,.32,0,-.21,.34,.12,0, .32,0,-.21,.7,.07,-.15,.34,.12,0,
    .34,.12,0,.7,.07,-.15,.72,.15,0, .7,.07,-.15,1,-.11,0,.72,.15,0,
    0,0,0,.34,.12,0,.32,0,.21, .32,0,.21,.34,.12,0,.7,.07,.15,
    .34,.12,0,.72,.15,0,.7,.07,.15, .7,.07,.15,.72,.15,0,1,-.11,0,
  ],3));
  const leafPositions=leafGeo.attributes.position;
  const leafUV=[];
  for(let i=0;i<leafPositions.count;i+=3) {
    const a=i+1,b=i+2;
    const second=[leafPositions.getX(a),leafPositions.getY(a),leafPositions.getZ(a)];
    leafPositions.setXYZ(a,leafPositions.getX(b),leafPositions.getY(b),leafPositions.getZ(b));
    leafPositions.setXYZ(b,...second);
    for(let j=i;j<i+3;j++)leafUV.push(leafPositions.getX(j),.5+leafPositions.getZ(j)*2);
  }
  leafGeo.setAttribute('uv',new T.Float32BufferAttribute(leafUV,2));
  leafGeo.computeVertexNormals();
  // Each named asset has one mesh per material. Its pieces move together in the Inspector.
  function asset(parent,name,x,y,z,draw,rotation=0,shadow=true) {
    const node=new T.Group();
    node.name=name;
    node.userData.worldObject=true;
    node.position.set(x,y,z);
    node.rotation.y=rotation;
    parent.add(node);
    const buckets=new Map(), blockers=[];
    const blockingKeys=solidParts.filter(([label])=>label.test(name)).map(([,keys])=>keys);
    function stamp(geo,key,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0,register=true) {
      if(!buckets.has(key)) buckets.set(key,[]);
      const transform=new T.Matrix4().compose(new T.Vector3(x,y,z),
        rx instanceof T.Quaternion?rx:new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),
        new T.Vector3(sx,sy,sz));
      if(register&&blockingKeys.some(rule=>rule.test(key))) {
        if(geo===boxGeo && rx===0 && rz===0) {
          blockers.push([x,y,z,sx,sy,sz,ry]);
        } else {
          if(!geo.boundingBox)geo.computeBoundingBox();
          const b=geo.boundingBox.clone().applyMatrix4(transform);
          blockers.push([...b.getCenter(new T.Vector3()).toArray(),...b.getSize(new T.Vector3()).toArray(),0]);
        }
      }
      const copy=geo.index?geo.toNonIndexed():geo.clone();
      copy.applyMatrix4(transform);
      if(material(key).map)surfaceUV(copy,key);
      buckets.get(key).push(copy);
    }
    const box=(key,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0)=>stamp(boxGeo,key,x,y,z,sx,sy,sz,rx,ry,rz);
    const rock=(key,x,y,z,sx,sy,sz)=>stamp(rockGeo,key,x,y,z,sx,sy,sz,spread(.7),rand()*6.28,spread(.7));
    const blob=(key,x,y,z,sx,sy,sz)=>stamp(softGeo,key,x,y,z,sx,sy,sz,0,rand()*6.28);
    function pole(key,a,b,r) {
      const start=new T.Vector3(...a),end=new T.Vector3(...b);
      const delta=end.clone().sub(start), p=start.lerp(end,.5);
      if(delta.lengthSq()<1e-8)return;
      if(blockingKeys.some(rule=>rule.test(key))) {
        const planar=Math.hypot(delta.x,delta.z);
        blockers.push([p.x,p.y,p.z,r*2,Math.abs(delta.y)+r*2,planar+r*2,
          planar>.001?Math.atan2(delta.x,delta.z):0]);
      }
      stamp(poleGeo,key,p.x,p.y,p.z,r,delta.length(),r,
        new T.Quaternion().setFromUnitVectors(up,delta.normalize()),0,0,false);
    }
    draw({box,rock,blob,pole,stamp});
    for(const [key,pieces] of buckets) {
      const merged=mergeGeometries(pieces);
      const surface=mesh(node,mergeVertices(merged),material(key),String(key));
      merged.dispose();
      surface.castShadow=shadow;
      if(shadow)surface.userData.worldCastsShadow=true;
      pieces.forEach(piece=>piece.dispose());
    }
    if(blockers.length)node.userData.walkBoxes=blockers;
    return node;
  }

  const basin=area('Vallei · terrein, rivier en oevers');
  const terrain=new T.PlaneGeometry(154,108,222,160).rotateX(-Math.PI/2);
  const positions=terrain.attributes.position;
  const colors=[];
  const low=new T.Color(), high=new T.Color();
  const land=new T.MeshStandardMaterial({name:'Zand, mos en rivierbodem',vertexColors:true,roughness:1});
  for(let i=0;i<positions.count;i++) {
    const x=positions.getX(i),z=positions.getZ(i),y=elevation(x,z);
    positions.setY(i,y);
    if(y<.46) low.set(swamp(x,z)?0x555435:0x478f75),high.setHex(y<-.6?0x237d79:0xb8ab6e);
    else if(z<-27&&x<-30) low.setHex(0x766348),high.setHex(0x98805d);
    else low.setHex(0x446e34),high.setHex(0x91a953);
    low.lerp(high,clamp(.47+ripple(x,z)*.27+spread(.27),0,1));
    colors.push(low.r,low.g,low.b);
  }
  terrain.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  terrain.computeVertexNormals();
  const groundMaterial=paintValleyGrass(terrain,land,(x,y,z)=>y>.56&&!swamp(x,z)&&(z>=-27||x>=-30));
  mesh(basin,terrain,groundMaterial,'Doorlopend reliëf met rivierbedding').userData.worldObject=true;

  function water(parent,name,accept) {
    const vertices=[], shades=[];
    const step=.75;
    const c=new T.Color();
    for(let x=-77;x<77;x+=step) for(let z=-54;z<54;z+=step) {
      if(!accept(x+step/2,z+step/2))continue;
      if(elevation(x+step/2,z+step/2)>.4)continue;
      for(const [dx,dz] of [[0,0],[0,step],[step,0],[step,0],[0,step],[step,step]]) {
        const a=x+dx,b=z+dz;
        vertices.push(a,waterline,b);
        const shallow=clamp(1+elevation(a,b)/2.3,0,1);
        c.setHex(swamp(a,b)?0x248881:0x057c87).lerp(new T.Color(0x5fdccb),shallow*.75);
        c.multiplyScalar(.91+.15*ripple(a,b)+.07*Math.sin(a*7+b*2.1));
        shades.push(c.r,c.g,c.b);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(shades,3));
    geo.computeVertexNormals();
    const sheet=mesh(parent,geo,new T.MeshStandardMaterial({name:'Turquoise water',vertexColors:true,
      roughness:.37,metalness:.08}),name);
    sheet.userData.worldObject=true;
  }
  const village=area('Dorp · markteiland');
  const mine=area('Mijnterrassen · koper en steenkool');
  const farm=area('Boerderij · akkers en dieren');
  const jungle=area('Waterval · orchideeënjungle');
  const fishing=area('Visvijver · oostelijke oever');
  const mangrove=area('Mangrovemoeras · vlonders en ruïne');
  water(basin,'Rivierlus en oostelijke uitloop',(x,z)=>!swamp(x,z)&&ellipse(x,z,...pond,18.3,14.4)>1);
  water(fishing,'Afzonderlijke visvijver',(x,z)=>ellipse(x,z,...pond,18.3,14.4)<=1);
  water(mangrove,'Ondiepe getijdengeulen',swamp);

  const walkingRoutes=[{width:1.73,line:fishingDeck}], plots=[];
  const pathClear=(x,z,margin)=>walkingRoutes.every(({width,line})=>distance(x,z,line)>=width/2+margin);
  function reservePlot(x,z,w,d,angle) {
    const c=Math.cos(angle),s=Math.sin(angle);
    plots.push((px,pz,margin)=>{
      const dx=px-x,dz=pz-z;
      return Math.abs(dx*c-dz*s)>w/2+margin||Math.abs(dx*s+dz*c)>d/2+margin;
    });
  }
  function route(parent,name,points,width,key='dirt',height=(x,z)=>Math.max(.15,elevation(x,z))+.085) {
    const curve=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)),false,'centripetal');
    const count=Math.ceil(curve.getLength()*2);
    if(typeof key==='string')walkingRoutes.push({width,line:curve.getSpacedPoints(count).map(p=>[p.x,p.z])});
    const v=[],idx=[],colors=[];
    for(let i=0;i<=count;i++) {
      const t=i/count,p=curve.getPointAt(t),d=curve.getTangentAt(t);
      for(const offset of [-1,-.5,0,.5,1]) {
        const w=width*.5*offset*(1+.07*Math.sin(t*90+offset));
        const x=p.x+d.z*w,z=p.z-d.x*w;
        v.push(x,height(x,z,i/count),z);
        const shade=Math.abs(offset)===1?.79:1;
        colors.push(shade,shade,shade);
      }
      for(let j=0;i>0&&j<4;j++) {
        const b=(i-1)*5+j;
        idx.push(b,b+5,b+1,b+1,b+5,b+6);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const surface=material(key).clone();
    surface.vertexColors=true;
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    if(surface.map)surfaceUV(geo,key);
    const road=mesh(parent,geo,surface,name);
    road.material.side=T.DoubleSide;
    road.userData.worldObject=true;
    if(typeof key==='string') {
      const wallPositions=[],wallIndices=[];
      for(let i=0;i<count;i++)for(const offset of [0,4]) {
        const a=((i*5)+offset)*3,b=(((i+1)*5)+offset)*3;
        const lowA=Math.min(v[a+1]-.08,elevation(v[a],v[a+2])-.08);
        const lowB=Math.min(v[b+1]-.08,elevation(v[b],v[b+2])-.08);
        if(Math.max(v[a+1]-lowA,v[b+1]-lowB)<.27)continue;
        const k=wallPositions.length/3;
        wallPositions.push(v[a],v[a+1],v[a+2],v[b],v[b+1],v[b+2],v[a],lowA,v[a+2],v[b],lowB,v[b+2]);
        wallIndices.push(k,k+1,k+2,k+2,k+1,k+3);
      }
      if(wallIndices.length){
        const foundation=new T.BufferGeometry();
        foundation.setAttribute('position',new T.Float32BufferAttribute(wallPositions,3));
        foundation.setIndex(wallIndices);
        foundation.computeVertexNormals();
        const stone=material('stone').clone();
        stone.side=T.DoubleSide;
        if(stone.map)surfaceUV(foundation,'stone');
        mesh(parent,foundation,stone,'Keermuur · '+name);
      }
    }
  }
  route(mine,'Aardeweg naar de mijnen',pathToMine,3.05,'dirt',(x,z)=>Math.max(1.3,elevation(x,z)+.065));
  route(farm,'Landweg naar het erf en de zuidbrug',farmPath,3.0);
  farmLanes.forEach((lane,i)=>route(farm,'Landweg · erfpassage '+(i+1),lane,i===1?.93:1.75,'cobble',(x,z)=>Math.max(.15,elevation(x,z))+.12));
  route(fishing,'Rondweg visvijver',eastPath.slice(2),2.15);
  route(jungle,'Landweg · uitzicht op de waterval',waterfallPath,1.8);
  route(village,'Dorpsweg naar de zuidbrug',[[4,20.25],[3,17],[1,13],[1,8],[-1,5],[-5,3]],2);
  route(village,'Dorpsweg naar de boogbrug',[[-5,2],[4,1],[12,2],[18,2]],2.5);
  route(village,'Westelijke dorpssteeg',[[-22,10],[-24,5],[-24,-1],[-24,-8],[-18,-13],[-12,-16],[-6,-17],[0,-15],[8,-13],[13,-8],[13,-2],[12,2]],1.45);

  for(const [parent,x,z,labels] of [
    [village,3.8,.28,['Visvijver']],
    [village,1.43,7.6,['Boerderij en mijnen']],
    [farm,-12.1,39.4,['Boerderij']],
    [farm,-49.65,23.2,['Erf']],
    [farm,-49.9,12.3,['Mijnen']],
    [mine,-41.8,-18.3,['Goud en zilver']],
    [mine,-49.7,-10.7,['Koper']],
    [fishing,30.9,1.05,['Vissteiger']],
    [jungle,52.95,-22.3,['Uitzicht op waterval']],
    [mangrove,47.7,46.6,['Ruïne']],
  ]) {
    const sign=asset(parent,'Wegwijzer · '+labels[0],x,elevation(x,z),z,({box})=>{
      box('timber',0,.70,0,.15,1.4,.15);
      box('plank',0,1.6,0,1.18,.54,.11);
    });
    sign.userData.walkBoxes=[[0,.70,0,.15,1.4,.15,0]];
    sign.userData.routeLabels=labels;
  }

  function baseAsset(parent,name,x,z,draw,rotation=0) {
    return asset(parent,name,x,elevation(x,z),z,draw,rotation);
  }
  function house(parent,name,x,z,w,d,wall,roof,angle=0,floor=elevation(x,z),forge=false) {
    const building=asset(parent,name,x,floor,z,({box,rock,pole})=>{
      const h=w*.48, rise=w*.44;
      box('stone',0,-.045,0,w+.42,.73,d+.42);
      box(wall,0,h/2+.24,0,w,h,d);
      for(const px of [-w*.49,w*.49])for(const pz of [-d*.51,d*.51])
        box('timber',px,h/2+.33,pz,.19,h+.3,.2);
      for(const s of [-1,1]) {
        const length=Math.hypot(w*.59,rise);
        const a=Math.atan2(rise,w*.59)*-s;
        box(roof,s*w*.295,h+.23+rise*.5,0,length,.18,d+.65,0,0,a);
        for(let i=0;i<8;i++) {
          const t=i/8;
          box(roof==='clay'&&i%3===0?'clayLight':roof,s*(.04+w*.579*t),h+.35+rise*(1-t),0,
            .095,.08,d+.7,0,0,a);
        }
        for(let tile=-d/2-.23;tile<d/2+.24;tile+=.31) {
          box(roof==='clay'&&rand()<.4?'clayLight':roof,s*w*.295,h+.34+rise*.5,tile,
            length,.09,.062,0,0,a);
        }
        for(const pz of [-d*.51,d*.51]) {
          pole('timber',[0,h+.25+rise,pz],[s*w*.57,h+.24,pz],.09);
          for(let i=0;i<6;i++) {
            const t=(i+.5)/6;
            box(wall,s*w*.5*t,h+.23+rise*(1-t)/2,pz,w/11,rise*(1-t),.13);
          }
        }
        for(const pz of [-d*.27,d*.27]) {
          box('timber',s*(w*.5+.03),h*.64,pz,.13,.86,.92);
          box('dark',s*(w*.5+.105),h*.65,pz,.04,.62,.65);
          box('plank',s*(w*.5+.13),h*.65,pz,.05,.69,.08);
          box('plank',s*(w*.5+.13),h*.66,pz,.05,.08,.72);
        }
        const px=s*w*.33;
        box('timber',px,h*.67,d*.5+.05,.98,.92,.19);
        box('dark',px,h*.67,d*.5+.16,.75,.66,.05);
        box('plank',px,h*.67,d*.5+.2,.08,.72,.06);
        box('plank',px,h*.67,d*.5+.2,.8,.08,.06);
      }
      box('timber',0,.99,d*.5+.07,w*.25,1.6,.19);
      box(forge?'glow':'plank',0,.93,d*.5+.18,w*.19,1.36,.1);
      box('lightStone',0,.16,d*.55,w*.32,.24,.77);
      box('timber',0,h+.29,d*.525,w+.17,.15,.18);
      box('timber',0,h+.29,-d*.525,w+.17,.15,.18);
      box('stone',w*.26,h+rise*.76,-d*.24,.54,1.55,.59);
      box('dark',w*.26,h+rise*.76+.74,-d*.24,.68,.2,.72);
      if(Math.abs(angle)>1) {
        const front=-w*.5;
        box('timber',front-.08,1.14,0,.19,1.88,w*.29);
        box(forge?'glow':'plank',front-.185,1.12,0,.08,1.6,w*.2);
        box('lightStone',front-.37,.12,0,.75,.23,w*.51);
        if(roof==='straw'||wall==='red') {
          const width=Math.min(d*.75,7.8);
          box('plank',front-.78,.28,0,1.5,.2,width);
          box(roof,front-.73,h-.08,0,1.63,.18,width+.42,0,0,.18);
          for(const k of [-1,1]) {
            pole('timber',[front-1.37,.27,k*width*.43],[front-1.37,h-.09,k*width*.43],.115);
            box('plank',front-.247,.95,k*.31,.07,1.25,.075,.49*k);
          }
        }
        if(forge) {
          box('dark',front-.41,.46,0,.71,.83,1.51);
          rock('glow',front-.64,.77,0,.32,.5,.5);
          box('iron',front-.83,.63,-1.55,.61,.62,.68);
        }
      }
    },angle);
    building.userData.walkFootprint=[w+.42,d+.42];
    reservePlot(x,z,w+1,d+1,angle);
    return building;
  }

  baseAsset(village,'Geplaveid marktplein',-6,1,({box,stamp})=>{
    stamp(diskGeo,'cobble',0,.005,0,9,.17,7.1);
    for(let row=-13;row<=13;row++)for(let col=-16;col<=16;col++) {
      const x=col*.52+(row%2)*.25,z=row*.48;
      if(ellipse(x,z,0,0,8.85,7.05)<1)
        box(rand()>.26?'cobble':'lightStone',x,elevation(x-6,z+1)-elevation(-6,1)+.09,z,.48,.12,.43,0,spread(.16));
    }
  });
  baseAsset(village,'Ronde beplante marktkern',-6,1,({rock,stamp,pole,blob})=>{
    stamp(diskGeo,'dirt',0,.21,0,2.8,.47,2.73);
    for(let i=0;i<24;i++) {
      const a=i/24*Math.PI*2;
      rock('lightStone',2.62*Math.cos(a),.33,2.62*Math.sin(a),.47,.39,.45);
      blob(i%3?'leaf':'pink',2*Math.cos(a),.48+rand()*.36,2*Math.sin(a),.44,.45,.43);
    }
    pole('timber',[0,.2,0],[.25,2.65,.15],.26);
    for(let i=0;i<19;i++) {
      const a=i*2.4,r=rand()*2.2;
      blob(i%3?'leaf':'pink',Math.cos(a)*r,2.5+rand()*1.25,Math.sin(a)*r,.95,.72,.9);
    }
  });
  house(village,'Grote markthal met rieten dak',-7,-11,6.6,11,'plaster','straw',Math.PI/2);
  const forge=house(village,'Smidse met gloeiende vuurhaard',7,-9,6.1,5.2,'dark','coal',Math.PI/2);
  const fire=new T.PointLight(0xff841b,36,7,2);
  fire.position.set(-4.05,1.55,0);
  forge.add(fire);
  [[-20,-6,4.4],[-20,4,4.6],[-15,-3,3.5],[-17,11,4.4],[-5,16,4.2],
    [7.6,15,3.8],[7.3,7.7,4.6],[12,9,3.1],[-1,-19,3],[5,-17,3.5]].forEach(([x,z,w],i)=>
    house(village,'Dorpshuis '+(i+1),x,z,w,w*.81,'plaster',i===6?'coal':'clay',Math.PI/2+spread(.6)));
  [[-13,1,'purple'],[-14,-3,'cream'],[-1,-5,'orange'],[2,-2,'crystal'],[-9,7,'orange'],[-3.3,4.6,'orange']].forEach(([x,z,color],i)=>
    baseAsset(village,'Marktkraam '+(i+1),x,z,({box,blob})=>{
      for(const a of [-1,1])for(const b of [-1,1])box('timber',a*.8,.9,b*.48,.12,1.8,.12);
      box('plank',0,.8,0,1.8,.14,1.15);
      for(let k=0;k<8;k++)box(k%3?color:'cream',(k-3.5)*.25,1.79,0,.25,.09,1.47,.1);
      for(let k=0;k<7;k++)blob(k%2?'orange':'lime',spread(1.5),.95,spread(.7),.15,.13,.14);
    },spread(1)));
  function garden(parent,name,x,z,w,d,color,angle=0) {
    reservePlot(x,z,w,d,angle);
    return baseAsset(parent,name,x,z,({box,blob})=>{
      box('dirt',0,.02,0,w,.14,d);
      for(let r=-w/2+.4;r<w/2;r+=.64) {
        box('timber',r,.07,0,.12,.14,d);
        for(let t=-d/2+.3;t<d/2;t+=.48)blob(color,r+.25,.22,t,.22,.23,.22);
      }
    },angle);
  }
  [[-15,7,4.2,3],[-4.5,11,3.65,3],[-17,-10,3.3,2.4],[9.2,-4.2,3.15,3.0]].forEach(([x,z,w,d],i)=>
    garden(village,'Dorpsmoestuin '+(i+1),x,z,w,d,'leaf',spread(.65)));

  function bridge(name,a,b,width,rise,materialKey) {
    const [ax,az]=a,[bx,bz]=b,l=Math.hypot(bx-ax,bz-az),x=midpoint(ax,bx),z=midpoint(az,bz);
    const angle=Math.atan2(-(bz-az),bx-ax);
    const ay=Math.max(.85,elevation(ax,az)),by=Math.max(1.13,elevation(bx,bz));
    asset(village,name,x,0,z,({box,rock})=>{
      const arc=t=>Math.max(0,1-(2*t-1)**2);
      const surface=t=>T.MathUtils.lerp(ay,by,t)+.12+rise*arc(t);
      const n=Math.ceil(l/.43);
      for(let i=0;i<n;i++) {
        const t=(i+.5)/n,u=(t-.5)*l,y=surface(t);
        const opening=Math.sqrt(Math.max(0,1-((t-.5)/.37)**2));
        const bottom=opening>0?-.72+(rise+.55)*opening:-.85;
        const tilt=Math.atan2(surface((i+1)/n)-surface(i/n),l/n);
        box('cobble',u,y-.16,0,l/n+.055,.32,width,0,0,tilt);
        for(const side of [-1,1]) {
          const v=side*(width/2-.15);
          if(y-bottom>.17)box(materialKey,u,(y+bottom)/2,v,l/n+.037,y-bottom,.34);
          box(i%3?'stone':'lightStone',u,y+.22,v,l/n+.04,.44,.38,0,0,tilt);
          if(i%4===0)rock('lightStone',u,y+.44,v,.25,.16,.28);
        }
      }
    },angle);
  }
  bridge('Brede stenen boogbrug naar de visvijver',[17,2],[29,2],3.7,2,'stone');
  bridge('Smalle zuidbrug',[4,20],[5,32],1.85,1.25,'stone');
  route(farm,'Landweg · oprit zuidbrug',[[5,31.7],[4.4,33],[2.5,35],[-2,36.8],[-11,38]],2.25,
    'dirt',(x,z)=>Math.max(elevation(x,z)+.065,1.23-Math.max(0,z-33)*.035));
  route(village,'Dorpsweg · oprit stenen boogbrug',[[15.5,2],[16.2,2],[17.22,2]],2.6,
    'cobble',(x,z)=>Math.max(elevation(x,z)+.075,.97));

  function terrace(parent,name,x,z,rx,rz,top,key) {
    const foundation=elevation(x,z);
    return asset(parent,name,x,foundation,z,({stamp,rock})=>{
      const h=top-foundation;
      const uneven=a=>1+.061*Math.cos(3*a+x)+.033*Math.sin(7*a+z);
      const shell=diskGeo.clone();
      const p=shell.attributes.position;
      for(let i=0;i<p.count;i++) {
        const factor=uneven(Math.atan2(p.getZ(i),p.getX(i)));
        p.setX(i,p.getX(i)*factor);
        p.setZ(i,p.getZ(i)*factor);
      }
      shell.computeVertexNormals();
      stamp(shell,key,0,h/2-.22,0,rx,h+.45,rz);
      shell.dispose();
      for(let i=0;i<Math.ceil((rx+rz)*3);i++) {
        const a=i/(Math.ceil((rx+rz)*3))*Math.PI*2;
        const px=rx*Math.cos(a)*uneven(a),pz=rz*Math.sin(a)*uneven(a);
        if(parent===mine&&mineCorridors.some(path=>distance(x+px,z+pz,path)<1.8))continue;
        rock(key==='copper'?'stone':key,px,h*.42,pz,
          .73+rand()*.73,h*.5+.35,.65+rand()*.75);
        if(i%2===0)rock('lightStone',px,h-.11,pz,.65,.25,.52);
      }
    });
  }
  const tiers=[
    [-58,-26,15,9,3.2,'copper'],[-62,-31,12,8.5,5.2,'copper'],
    [-63,-36,10,7.2,7.2,'copper'],[-63,-41,8,6,9.2,'copper'],
    [-36,-38,11,8,4,'coal'],[-34,-43,10,7,6.4,'coal'],
    [-34,-49.2,7.6,4.4,8.5,'stone']
  ];
  tiers.forEach(([x,z,rx,rz,y,key],i)=>terrace(mine,(i<4?'Kopergroeve · terras ':'Donkere groeve · terras ')+(i+1),x,z,rx,rz,y,key));
  function portal(name,x,z,y,w,key) {
    asset(mine,name,x,y,z,({box,rock,pole})=>{
      const h=w*.9,d=3.5;
      box('dark',0,0,-d*.44,w,.18,d);
      box('dark',0,h*.45,-d,w,h,.28);
      box('dark',0,h,-d*.5,w,.25,d);
      for(const side of [-1,1]) {
        box(key,side*w*.67,h*.46,-d*.5,w*.34,h,d);
        pole('timber',[side*w*.48,.02,.1],[side*w*.43,h,.1],.17);
        pole('timber',[side*w*.48,.02,-1.7],[side*w*.43,h,-1.7],.14);
        rock(key,side*w*.81,h*.57,-.48,w*.42,h*.68,2);
      }
      rock(key,0,h+1.08,-1.4,w*.97,1.02,2);
      box('plank',0,h,.18,w*1.14,.28,.3);
      box('timber',0,h,-1.7,w,.22,.22);
    });
  }
  portal('Kopermijn · houten tunnelportaal',-53,-24,3.2,2.5,'stone');
  portal('Hoge kopermijn · houten tunnelportaal',-63,-39,7.2,2,'stone');
  portal('Donkere mijn · houten tunnelportaal',-32,-39,6.4,2.2,'coal');
  house(mine,'Houten laadloods met rood dak',-62,-14,8,4.6,'timber','red',Math.PI/2);
  function tracks(name,points,carts) {
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    asset(mine,name,0,0,0,({box,pole})=>{
      const steps=Math.ceil(curve.getLength()/.42);
      let prev;
      for(let i=0;i<=steps;i++) {
        const t=i/steps,p=curve.getPointAt(t),d=curve.getTangentAt(t);
        const a=new T.Vector3(-d.z,0,d.x).normalize();
        box('timber',p.x,p.y+.065,p.z,1.18,.12,.23,0,Math.atan2(-a.z,a.x));
        const rails=[-.39,.39].map(s=>[p.x+a.x*s,p.y+.18,p.z+a.z*s]);
        if(prev)rails.forEach((v,j)=>pole('iron',prev[j],v,.055));
        prev=rails;
      }
    });
    for(const [i,t] of carts.entries()) {
      const p=curve.getPointAt(t),d=curve.getTangentAt(t);
      asset(mine,'Mijnkar '+(i+1)+' · '+name,p.x,p.y+.19,p.z,({box,rock,stamp})=>{
        box('iron',0,.28,0,.81,.2,1.19);
        for(const s of [-1,1]) {
          box('timber',s*.4,.58,0,.12,.54,1.3);
          box('timber',0,.58,s*.61,.82,.54,.12);
          for(const k of [-1,1])stamp(poleGeo,'coal',s*.42,.2,k*.4,.18,.12,.18,0,0,Math.PI/2);
        }
        for(let j=0;j<7;j++)rock(i%2?'coal':'copper',spread(.62),.65,spread(.92),.22,.19,.22);
      },Math.atan2(d.x,d.z));
    }
  }
  tracks('Rails naar kopermijnlaadterrein',[[-53,3.24,-26],[-53,3.24,-24],[-53,3.24,-20],[-55,2.26,-17],[-60,1.32,-18],[-68,1.32,-18],[-72,1.32,-15],[-71,1.32,-10],[-66,1.32,-10]],[.44,.56,.68]);
  tracks('Rails naar donkere mijn',[[-32,6.43,-41],[-32,6.43,-39],[-32,6.43,-36.7],[-34,5.8,-34],[-38,4,-33],[-41,2,-31]],[.5]);
  baseAsset(mine,'Laadplaats met kraan, stammen en kisten',-53,-13,({box,pole,rock})=>{
    box('dirt',0,.01,0,8,.13,5);
    for(let i=0;i<12;i++) {
      const x=(i%4)*.68-3,z=Math.floor(i/4)*.66;
      box('plank',x,.33,z,.56,.64,.59);
      box('timber',x,.43,z+.31,.59,.09,.08);
    }
    for(let i=0;i<5;i++)pole('timber',[-2+i*.45,.19,-2],[-2+i*.45,.19,-.7],.16);
    pole('timber',[1,.12,1],[1,3.85,1],.18);
    pole('timber',[1,3.74,1],[3.3,2.7,-.9],.14);
    pole('iron',[3.23,2.72,-.83],[3.23,.7,-.83],.04);
    rock('copper',3.24,.52,-.84,.4,.32,.5);
  });
  function steps(parent,name,a,b,w) {
    const [ax,ay,az]=a,[bx,by,bz]=b,l=Math.hypot(bx-ax,bz-az),n=Math.ceil(l/.44);
    const yaw=Math.atan2(bx-ax,bz-az);
    asset(parent,name,ax,0,az,({box})=>{
      for(let i=0;i<n;i++) {
        const t=(i+.5)/n,y=T.MathUtils.lerp(ay,by,t),bottom=Math.min(ay,by)-.2;
        box(i%3?'stone':'lightStone',0,(y+bottom)/2,t*l,w,y-bottom,l/n+.04);
      }
    },yaw);
  }
  function mineStairs(name,points) {
    asset(mine,name,0,0,0,({box,pole})=>{
      const width=2.2;
      for(let i=1;i<points.length;i++) {
        const [ax,az,ay]=points[i-1],[bx,bz,by]=points[i];
        const span=Math.hypot(bx-ax,bz-az),yaw=Math.atan2(bx-ax,bz-az);
        const count=Math.ceil(Math.max(span/.37,Math.abs(by-ay)/.18));
        for(let j=0;j<count;j++) {
          const t=(j+.5)/count;
          const x=T.MathUtils.lerp(ax,bx,t),z=T.MathUtils.lerp(az,bz,t);
          const y=T.MathUtils.lerp(ay,by,(j+1)/count)+.085;
          box(j%4?'cobble':'lightStone',x,y-.125,z,width,.25,span/count+.08,0,yaw);
          if(j%4===0) {
            for(const side of [-1,1]) {
              const px=x+Math.cos(yaw)*side*.91,pz=z-Math.sin(yaw)*side*.91;
              const ground=elevation(px,pz)-.15;
              pole('timber',[px,Math.min(ground,y-.3),pz],[px,y+.64,pz],.079);
            }
          }
        }
        for(const side of [-1,1]) {
          const dx=Math.cos(yaw)*side*.91,dz=-Math.sin(yaw)*side*.91;
          pole('plank',[ax+dx,ay+.70,az+dz],[bx+dx,by+.70,bz+dz],.066);
        }
        box('cobble',bx,by+.035,bz,width,.12,.43,0,yaw);
      }
    });
  }
  mineStairs('Doorlopende toegangstrap · koperterrassen',copperAscent);
  mineStairs('Doorlopende toegangstrap · goud- en zilverterras',preciousAscent);
  route(mine,'Verbindingspad naar de kopertrap',[[-46,-11],[-53,-10],[-60,-9],[-64.4,-10.65],[-66,-12],[-66,-13.35]],2.12,
    'dirt',(x,z)=>Math.max(elevation(x,z)+.065,1.19+Math.min(.22,Math.max(0,-z-10.7)*.10)));
  asset(mine,'Bereikbare goud- en zilveraders bovenaan de trap',-34.6,8.5,-49.2,({rock,stamp})=>{
    const gold=new T.Color(0xe9a33b).getHex(), silver=0xd2dbe3;
    for(const [offset,key] of [[-1.6,gold],[1.55,silver]]) {
      for(let i=0;i<9;i++) {
        const x=offset+spread(1.7),z=spread(1.7);
        rock('coal',x,.26,z,.47+rand()*.27,.42+rand()*.29,.48);
        stamp(rockGeo,key,x+.16,.59+rand()*.12,z,.19+rand()*.13,.26+rand()*.19,.22,spread(.7),spread(.8));
      }
    }
  });
  for(const [x,z,y,key] of [[-67,-27,3.2,'copper'],[-58,-32,5.2,'copper'],[-67,-41,9.2,'copper'],[-39,-41,6.4,'coal']])
    asset(mine,'Blootliggende ertsaders',x,y,z,({rock})=>{
      for(let i=0;i<23;i++)rock(i%4?key:'stone',spread(5.5),rand()*.48,spread(2.5),.35+rand()*.55,.23+rand()*.55,.35+rand()*.55);
    });

  baseAsset(mine,'Losse ertsbokken en beboste scheiding tussen de groeves',-45,-37,({rock,blob})=>{
    for(let i=0;i<44;i++) {
      const x=spread(4),z=spread(14),y=elevation(-45+x,-37+z)-elevation(-45,-37);
      rock(i%3?'coal':'copper',x,y+.39,z,.36+rand()*.42,.29+rand()*.47,.49);
      if(i%7===0)blob('leaf',x+.31,y+.67,z,.71,.56,.67);
    }
  });

  house(farm,'Woonhuis aan het erf',-58,23,7.2,5.6,'plaster','clay',Math.PI/2);
  house(farm,'Rode schuur',-42,18.75,6.1,6.35,'red','red',Math.PI/2);
  baseAsset(farm,'Erf met hooibalen en waterbak',-44,24,({box,stamp})=>{
    for(let i=0;i<6;i++)box('straw',(i%3)*.95+1.8,Math.floor(i/3)*.65+.37,-1.55,.86,.65,1.2);
    stamp(poleGeo,'stone',-1,.29,1.85,.65,.52,.65);
    stamp(poleGeo,'crystal',-1,.55,1.85,.52,.07,.52);
  });
  const crops=[[-67,9,8.5,3.35,2.9,'orange'],[-69,15,7,3.4,2.25,'purple'],
    [-69,21,6,3.5,1.85,'fern'],[-68,27,6.6,3.25,1.6,'pink'],[-65,33,7,3.15,1.39,'leaf']];
  for(const [i,[x,z,rx,rz,top,key]] of crops.entries()) {
    terrace(farm,'Gebogen stenen akkerterras '+(i+1),x,z,rx,rz,top,'stone');
    asset(farm,'Gewasrijen terras '+(i+1),x,top,z,({box,blob,stamp})=>{
      stamp(diskGeo,'dirt',0,.065,0,rx*.97,.18,rz*.94);
      for(let row=-2;row<=2;row++)for(let j=-15;j<=15;j++) {
        const a=j*.079,r=rx*.92;
        if(Math.abs(Math.sin(a)*r)>rx*.94)continue;
        const px=Math.sin(a)*r,pz=row*rz*.29+(1-Math.cos(a))*rz*.48;
        box('timber',px,.156,pz,.44,.08,.37,0,-a);
        blob(key,px,.27+rand()*.12,pz,.24,.25+rand()*.18,.25);
      }
    });
  }
  garden(farm,'Moestuin naast het woonhuis',-53,30,6.4,5,'fern');
  garden(farm,'Moestuin aan zuidelijke landweg',-28,47.5,6,4,'leaf',-.17);
  baseAsset(farm,'Boomgaard met citrus en rood fruit',-56,42,({blob,pole})=>{
    for(let row=0;row<3;row++)for(let col=0;col<6;col++) {
      const x=col*2.8-7+spread(.55),z=row*2.8-3+spread(.58),y=elevation(x-56,z+42)-elevation(-56,42);
      const fruit=col<3?'orange':'pink';
      pole('timber',[x,y,z],[x+.11,y+1.31,z+.1],.13);
      blob('leaf',x,y+1.46,z,1.15,.89,1.07);
      for(let a=0;a<8;a++) {
        const angle=a*Math.PI/4+rand()*.25;
        blob(fruit,x+Math.cos(angle)*.87,y+1.43+spread(.62),z+Math.sin(angle)*.88,.18,.2,.19);
      }
    }
  });
  function paddock(name,x,y,z,key) {
    const enclosure=asset(farm,'Omheining met poort · '+name,x,y,z,({box,rock})=>{
      box(key,0,-.17,0,8.65,.5,6.5);
      for(const s of [-1,1]) {
        for(let i=0;i<=4;i++) {
          box('timber',-4.3+i*2.15,.51,s*3.2,.15,1.15,.17);
          if(i<4&&(s<0||i!==2))for(const y of [.37,.76])box('plank',-3.23+i*2.15,y,s*3.2,2.08,.12,.12);
          box('timber',s*4.3,.51,-3.2+i*1.6,.17,1.15,.15);
        }
        for(const y of [.37,.76])box('plank',s*4.3,y,0,.12,.12,6.4);
      }
      for(const y of [.37,.76])box('plank',.72,y,2.57,1.89,.12,.13,0,.55);
      box('timber',1.53,.54,2.12,.14,.59,.14);
      rock('lightStone',-3.3,.21,2.3,.62,.23,.45);
    });
    enclosure.children.find(part=>part.name===key).userData.walkSurface=true;
  }
  const pens=[['Koeien',-42,30,'lime'],['Schapen',-33,30,'lime'],['Varkens',-42,37.55,'dirt'],['Kippen',-33,37.55,'dirt']];
  pens.forEach(([name,x,z,key],type)=>{
    const y=elevation(x,z)+.075;
    paddock(name,x,y,z,key);
    const amounts=[4,5,4,10];
    for(let i=0;i<amounts[type];i++) {
      const col=i%3,row=Math.floor(i/3);
      const ax=x+(type===0?(i%2-.5)*3.1:(col-1)*2.12)+spread(.18);
      const az=z+(type===0?(Math.floor(i/2)-.5)*2.45:-1.6+row*1.12)+spread(.14);
      const bird=type===3, sheep=type===1, pig=type===2;
      const color=['cream','cream',0xe8a091,'cream'][type];
      const legHeight=[.67,.43,.30,.21][type];
      const size=[1,.72,.72,.34][type];
      const animal=new T.Group();
      animal.name=['Koe','Schaap','Varken','Kip'][type]+' '+(i+1);
      animal.userData.worldObject=true;
      animal.position.set(ax,y+.08,az);
      farm.add(animal);
      const root=new T.Group();
      root.name=animal.name+' · beweging';
      animal.add(root);
      const body=asset(root,'Romp',0,legHeight,0,({blob})=>{
        blob(color,0,.35*size,0,.47*size,.38*size,.74*size);
        if(type===0)for(let p=0;p<4;p++) {
          blob('dark',p%2?-.365:.365,.37,(p-1.5)*.29,.108,.26,.23);
        }
        if(sheep)for(let p=0;p<9;p++) {
          const a=p*2.399;
          blob('cream',Math.cos(a)*.23,.33+Math.sin(a)*.15,(p%3-1)*.29,.24,.25,.24);
        }
        if(bird)for(const side of [-1,1]) {
          blob(0xb78a58,side*.13,.13,-.04,.061,.118,.168);
        }
      });
      const head=asset(root,'Kop en hals',0,legHeight+(bird?.17:.49*size),.57*size,({blob,stamp,pole})=>{
        if(bird) {
          blob('cream',0,.073,.05,.083,.101,.091);
          blob('red',0,.173,.04,.034,.054,.072);
          stamp(coneGeo,'orange',0,.048,.161,.043,.107,.041,Math.PI/2);
          for(const side of [-1,1])blob('dark',side*.064,.09,.1,.015,.014,.014);
          return;
        }
        blob(sheep?'dark':color,0,.018,.12*size,.33*size,.27*size,.32*size);
        blob(type===0?0xdca696:color,0,-.095*size,.365*size,.25*size,.13*size,.14*size);
        for(const side of [-1,1]) {
          blob(type===0?'dark':color,side*.3*size,.14*size,.04,.18*size,.09*size,.12*size);
          blob('dark',side*.22*size,.062*size,.29*size,.028*size,.03*size,.025*size);
          if(type===0) pole('cream',[side*.21,.19,-.03],[side*.31,.31,.02],.041);
        }
      });
      const tail=asset(root,'Staart',0,legHeight+.37*size,-.65*size,({pole,blob})=>{
        const length=bird?-.11:-.09*size;
        pole(bird?'straw':color,[0,0,0],[0,bird?.096:-legHeight*.62,length],.038*size+.012);
        if(type===0)blob('dark',0,-legHeight*.62,length,.06,.12,.064);
      });
      const limbMaterial=bird?'orange':pig?color:'dark';
      const neck=asset(root,'Halsverbinding',0,0,0,({stamp})=>{
        stamp(poleGeo,sheep?'cream':color,0,.5,0,.19*size,1,.19*size);
      },0,false);
      const legs=[];
      for(const end of bird?[0]:[-1,1]) for(const side of [-1,1]) {
        const label='Poot '+(legs.length+1);
        const x=side*(bird?.061:.27*size),z=end*.46*size;
        const upper=asset(root,label+' · bovenbeen',0,0,0,({stamp})=>{
          stamp(poleGeo,limbMaterial,0,.5,0,bird?.025:.088*size,1,bird?.025:.088*size);
        },0,false);
        const lower=asset(root,label+' · onderbeen',0,0,0,({stamp})=>{
          stamp(poleGeo,limbMaterial,0,.5,0,bird?.017:.064*size,1,bird?.017:.064*size);
        },0,false);
        const foot=asset(root,label+' · voet',x,0,z,({blob})=>{
          blob(limbMaterial,0,.046*size,bird?.029:.011,bird?.028:.081*size,.046*size,bird?.055:.09*size);
        },0,false);
        legs.push({x,z,bend:bird||end<0?-1:1,upper,lower,foot});
      }
      root.traverse(part=>{
        if(!part.isMesh)return;
        part.castShadow=false;
        delete part.userData.worldCastsShadow;
      });
      animationTracks.push(...animateFarmAnimal({type,index:i,root,body,head,tail,neck,legs,legHeight}));
    }
  });
  house(farm,'Kippenhok',-30.5,36.75,1.35,1.45,'plank','straw',Math.PI/2);

  function palm({pole,stamp},x,y,z,h,tilt=1) {
    const dx=.18*h*tilt,dz=-.1*h;
    let previous=[x,y,z];
    for(let i=1;i<=5;i++) {
      const t=i/5,point=[x+dx*t*t,y+h*t,z+dz*t*t];
      pole(i%2?'timber':'plank',previous,point,h*(.041-.014*t));
      previous=point;
    }
    for(let i=0;i<8;i++) {
      const yaw=i*6.28/8+spread(.33),len=h*(.57+rand()*.22);
      stamp(leafGeo,i%3?'leaf':'lime',...previous,len,len*.68,len*.72,0,yaw,spread(.48));
    }
  }
  function fern({stamp},x,y,z,s) {
    for(let i=0;i<6;i++)stamp(leafGeo,i%2?'fern':'lime',x,y+.11,z,s,s*.86,s*.55,0,i*1.047+spread(.35),.25+rand()*.48);
  }
  function bloom({blob,pole},x,y,z,s,key) {
    pole('fern',[x,y,z],[x,y+s*.68,z],s*.06);
    for(let i=0;i<5;i++) {
      const a=i*1.257;
      blob(key,x+Math.cos(a)*s*.36,y+s*.69+Math.sin(a)*s*.14,z+Math.sin(a)*s*.27,s*.29,s*.24,s*.27);
    }
    blob('glow',x,y+s*.77,z,s*.17,s*.18,s*.17);
  }
  const shrubs=[];
  function greenery(parent,name,cx,cz,rx,rz,count,allow) {
    asset(parent,name,cx,0,cz,tools=>{
      const {rock}=tools;
      for(let i=0;i<count;i++) {
        const x=spread(rx*2),z=spread(rz*2),wx=cx+x,wz=cz+z,y=elevation(wx,wz);
        if(Math.abs(wx)>76||Math.abs(wz)>53||y<.56||!allow(wx,wz))continue;
        const r=rand(),h=1+rand()*2.1;
        const clearance=h*(r>=.65?.75:r<.28?.60:.38)+.35;
        if(!pathClear(wx,wz,clearance)||!plots.every(clear=>clear(wx,wz,clearance)))continue;
        if(r<.28)palm(tools,x,y,z,h,spread(2.6));
        else if(r<.54)fern(tools,x,y,z,h*.52);
        else if(r<.65)bloom(tools,x,y,z,h*.42,r<.6?'pink':'purple');
        else shrubs.push([wx,y,wz,h,rand()*2*Math.PI,rand()]);
        if(i%12===0)rock('glow',x+.25,y+.53,z,.075,.075,.075);
      }
    },0,false);
  }
  greenery(jungle,'Junglelaag achter de rivier',12,-43,38,10,440,(x,z)=>shore(x,z)>1.15);
  greenery(jungle,'Palmen en varens rond de waterval',61,-36,15,17,185,(x,z)=>shore(x,z)>1.35);
  greenery(basin,'Zuidelijke tropische bosrand',-5,46,24,7,160,(x,z)=>distance(x,z,farmPath)>4&&x>-22);
  greenery(basin,'Westelijke tropische bosrand',-69,0,7,7,90,()=>true);
  greenery(basin,'Oostelijke tropische bosrand',72,11,5,13,110,(x,z)=>shore(x,z)>1.25);
  greenery(village,'Oeverbeplanting en bloeiende palmen',-6,-2,26,26,250,(x,z)=>ring(x,z)<-1.7&&ring(x,z)>-5.8);
  greenery(farm,'Palmen tussen de erven en akkers',-52,16,21,34,185,(x,z)=>x<-50&&z>4&&
    (x<-73||z>47||x>-59&&z<17));
  greenery(mine,'Mijnrand met tropische opslag',-48,-37,28,16,185,(x,z)=>
    !mineCorridors.some(path=>distance(x,z,path)<2.2)&&!tiers.some(([tx,tz,rx,rz])=>ellipse(x,z,tx,tz,rx+2,rz+2)<1)&& (z<-40||x>-30||x<-73));

  greenery(basin,'Tropische begroeiing langs de buitenoever',-38,-1,15,30,225,(x,z)=>
    ring(x,z)>9.7&&ring(x,z)<13.4&&x>-46&&z>-18&&z<17);
  greenery(fishing,'Palmstroken tussen vijver en rivier',52,-5,24,20,240,(x,z)=>
    ellipse(x,z,...pond,18,14)>1.21&&shore(x,z)>1.4);
  greenery(farm,'Omzoming van boomgaard en meest westelijke percelen',-54,40,22,12,240,(x,z)=>
    z>47 || (x<-65&&z>37) || (x>-46&&x<-36&&z>42));
  greenery(village,'Dorpshagen en tuinen',-7,-3,19,17,190,(x,z)=>
    ring(x,z)<-3&&ellipse(x,z,-6,1,10.7,8.6)>1&&
    [[-7,-11,6],[7,-9,4.9],[-20,-6,3],[-20,4,3],[-15,-3,3],[-17,11,3],[-5,16,3],
      [3,15,3],[6,7,3],[12,9,2.1],[-1,-19,2.2],[5,-17,2.7]].every(([a,b,r])=>Math.hypot(x-a,z-b)>r)&&
    distance(x,z,[[4,20.25],[3,17],[1,13],[1,8],[-1,5],[-5,3]])>1.5&&distance(x,z,[[-5,2],[4,1],[12,2],[18,2]])>1.7);
  for(const [parent,name,x,z,size] of [
    [mine,'Rode hibiscus aan de koperweg',-43.8,-7,1.0],
    [farm,'Rode hibiscus aan de landweg',-19,34,1.6],
    [village,'Bloemrijke zuidoever',-11,19,1],
    [fishing,'Rode bloemen naast het vijverpad',70,7,1.32],
    [jungle,'Orchideeën tussen rotsen en waterval',62,-43,1.75],
  ])baseAsset(parent,name,x,z,tools=>{
    for(let i=0;i<7;i++) {
      const a=i*2.399,r=.5+rand()*1.08;
      const xx=Math.cos(a)*r,zz=Math.sin(a)*r;
      if(!pathClear(x+xx,z+zz,size*.72))continue;
      fern(tools,xx,0,zz,size*.98);
      bloom(tools,xx,.13,zz,size*(.58+rand()*.41),parent===jungle?'purple':'pink');
    }
  });

  asset(basin,'Rivierkeien en blauwe kristallen',0,0,0,({rock,stamp})=>{
    for(let i=0;i<540;i++) {
      const x=spread(151),z=spread(105),edge=shore(x,z);
      if(!pathClear(x,z,.85))continue;
      if(edge<-.85||edge>.74||swamp(x,z)||Math.abs(z-2)<2.3&&x>15&&x<31||
        Math.abs(x-4.5)<2&&z>18&&z<34)continue;
      const y=elevation(x,z);
      const s=.45+rand()*.65;
      rock(i%3?'stone':'lightStone',x,y+.15,z,s,s*.65,s*.83);
      if(i%4===0)stamp(rockGeo,'crystal',x+.32,y+.55,z-.21,s*.57,s*.88,s*.51,.12,.4,.35);
    }
    for(let i=0;i<175;i++) {
      const a=i/175*6.283,r=rand()<.6?1:1.41;
      const x=-6+Math.cos(a)*25*r,z=-2+Math.sin(a)*26*r;
      if(Math.abs(shore(x,z))>1.3||Math.abs(z-2)<2.5&&x>15||Math.abs(x-4.5)<2&&z>18)continue;
      const y=elevation(x,z),s=.43+rand()*.65;
      rock(i%4?'stone':'lightStone',x,y+.12,z,s,s*.64,s*.84);
      if(i%6===0)stamp(rockGeo,'crystal',x-.28,y+.47,z+.12,s*.51,s*.81,s*.57,spread(.5),rand(),spread(.5));
    }
  },0,false);

  asset(jungle,'Hoge rotswand en trapsgewijze waterval',61,0,-45,({rock,blob,pole})=>{
    for(let i=0;i<80;i++) {
      const t=rand(),x=8-t*26+spread(12),z=-6+t*18+spread(7);
      const wx=x+61,wz=z-45;
      if(distance(wx,wz,cascadeRoute)<1.9)continue;
      const y=elevation(wx,wz),s=.9+rand()*2.2;
      rock(i%4?'stone':'dark',x,y+s*.36,z,s,s*(1+rand()),s*.86);
      if(i%4===0)blob('leaf',x,y+s*1.35,z,s*.66,s*.33,s*.62);
    }
    // Rock sill behind the lip supports the upper pool.
    for(let i=0;i<9;i++) {
      const x=6-i*.6;
      rock(i%2?'stone':'dark',x,3.8,-3.3,1.14,4.2,2);
    }
    for(let i=0;i<15;i++) {
      const t=i/14,x=5.1-1.6*t,z=-8+4.8*t;
      for(const side of [-1,1]) {
        rock(i%3?'stone':'dark',x+side*(2.5+rand()*.45),3.7,z,1.24,4.2,1.6);
      }
      rock('stone',x,3.55,z,2.1,4.2,1.63);
    }
    for(const [x,z,y,s] of [[4,-5,7.8,1.65],[-1,-3,6.35,1.45],[7,1,3.4,1.65],[-6,6,3,1.23],[-15,9,2,1.2]]) {
      for(let j=0;j<3;j++)bloom({blob,pole},x+spread(1.7),y,z+spread(1.5),s*(.7+rand()*.45),'purple');
    }
  });
  const falls=[
    [[66,-53],[65,-50],[64,-47],[62.5,-45],[60,-43],[58,-41]],[8.2,8.2,7.85,3.15,.85,.045],
    [[56,-39.8],[54,-38.5],[51,-36],[47,-34.9],[44,-33]],[.05,.53,.42,.25,.04],
  ];
  for(let i=0;i<falls.length;i+=2) {
    const points=falls[i], heights=falls[i+1];
    route(jungle,i?'Stroomversnellingen':'Waterval · vallend watervlak',points,i?4.7:4,0x4cbec4,(x,z)=>{
      for(let j=1;j<points.length;j++) {
        if(z<=points[j][1])return T.MathUtils.lerp(heights[j-1],heights[j],clamp((z-points[j-1][1])/(points[j][1]-points[j-1][1]),0,1));
      }
      return heights.at(-1);
    });
  }
  asset(jungle,'Witte waterbanen op de waterval',0,0,0,({pole})=>{
    const route=[[66,8.28,-53],[65,8.28,-50],[64,7.93,-47],[62.5,3.23,-45],[60,.93,-43],[58,.125,-41]];
    for(let i=0;i<21;i++) {
      const dx=spread(3.8);
      for(let j=1;j<route.length;j++) {
        const a=route[j-1],b=route[j];
        const start=rand()*.36,end=Math.min(1,start+.35+rand()*.4);
        const point=t=>[T.MathUtils.lerp(a[0],b[0],t)+dx,T.MathUtils.lerp(a[1],b[1],t),T.MathUtils.lerp(a[2],b[2],t)];
        pole(i%3?'foam':'crystal',point(start),point(end),.045+rand()*.05);
      }
    }
  },0,false);
  asset(basin,'Schuim in de stroomversnellingen en uitloop',0,0,0,({blob})=>{
    for(const [x,z] of [[52,-36],[44,-33],[29,-27],[72,38],[74,47],[77,52]]) {
      for(let i=0;i<41;i++) {
        const a=x+spread(6),b=z+spread(3.2);
        if(shore(a,b)<-.6&&a<77)blob(i%4?'foam':'crystal',a,.054,b,.2+rand()*.27,.018,.07+rand()*.17);
      }
    }
  },0,false);
  const foam=asset(jungle,'Schuim aan de voet van de waterval',58,.1,-41,({blob})=>{
    for(let i=0;i<90;i++) {
      const x=spread(8),z=spread(5);
      blob(i%4?'foam':'crystal',x,rand()*.12,z,.15+rand()*.29,.029,.08+rand()*.21);
    }
  },0,false);

  function boardwalk(parent,name,points,width) {
    const curve=new T.CatmullRomCurve3(points.map(([x,z,y])=>new T.Vector3(x,y,z)),false,'centripetal');
    const n=Math.ceil(curve.getLength()/.37), cuts=[];
    for(let i=0;i<=n;i++) {
      const t=i/n,p=curve.getPointAt(t),d=curve.getTangentAt(t);
      const side=new T.Vector3(d.z,0,-d.x).normalize();
      const left=p.clone().addScaledVector(side,-width/2),right=p.clone().addScaledVector(side,width/2);
      p.y=Math.max(p.y,elevation(p.x,p.z)+.105,elevation(left.x,left.z)+.10,elevation(right.x,right.z)+.10);
      cuts.push({left,right,p,y:p.y});
    }
    // Eliminate abrupt changes at banks while keeping the deck above the ground.
    for(let pass=0;pass<2;pass++) {
      const order=pass?cuts.toReversed():cuts;
      for(let j=1;j<order.length;j++) order[j].y=Math.max(order[j].y,order[j-1].y-.13);
    }
    walkingRoutes.push({width,line:cuts.map(({p})=>[p.x,p.z])});
    const node=asset(parent,name,0,0,0,({pole})=>{
      cuts.forEach(({left,right,y},i)=>{
        if(i%5!==0&&i!==n)return;
        for(const edge of [left,right]) {
          pole('timber',[edge.x,elevation(edge.x,edge.z)-.13,edge.z],[edge.x,y-.06,edge.z],.12);
        }
      });
    });
    const pos=[],indices=[],colors=[];
    cuts.forEach(({left,right,y},i)=>{
      for(const edge of [left,right])pos.push(edge.x,y,edge.z,edge.x,y-.17,edge.z);
      if(!i)return;
      const k=(i-1)*4;
      for(const j of [k,k+4,k+2,k+2,k+4,k+6, k,k+4,k+1,k+1,k+4,k+5,
        k+2,k+3,k+6,k+3,k+7,k+6])indices.push(j);
    });
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setIndex(indices);
    const deck=geo.toNonIndexed();
    geo.dispose();
    deck.computeVertexNormals();
    for(let i=0;i<deck.attributes.position.count;i++) {
      const shade=Math.floor(i/18)%5===0?.68:1;
      colors.push(shade,shade,shade);
    }
    deck.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const surface=material('plank').clone();
    surface.vertexColors=true;
    surface.side=T.DoubleSide;
    if(surface.map)surfaceUV(deck,'plank');
    mesh(node,deck,surface,'Doorlopend plankendek').userData.walkSurface=true;
  }
  boardwalk(fishing,'Houten visserssteiger op palen',fishingDeck,1.73);
  house(fishing,'Vissershut op palen',47,-8,4,3.4,'plank','straw',Math.PI/2,1.15);
  const veranda=asset(fishing,'Dragende palen van de vissershut',47,0,-8,({pole,box})=>{
    for(const x of [-1.6,1.6])for(const z of [-1.8,1.8])
      pole('timber',[x,elevation(x+47,z-8)-.2,z],[x,1.33,z],.17);
    box('plank',0,1.03,0,5,.25,4.8);

  });
  veranda.children.find(o=>o.name==='plank').userData.walkSurface=true;
  for(const [i,[x,z,angle]] of [[48,-2,-.55],[51,-3,-.89]].entries()) {
    asset(fishing,'Houten vissersboot '+(i+1),x,.04,z,({box,pole})=>{
      const stations=[[-1.28,.045],[-.84,.49],[-.34,.58],[.39,.57],[.84,.43],[1.28,.05]];
      for(let j=1;j<stations.length;j++) {
        const [a,w]=stations[j-1],[b,v]=stations[j];
        box('timber',0,.025,midpoint(a,b),w+v,.15,b-a+.18);
        for(const s of [-1,1]) {
          pole('plank',[s*w,.22,a],[s*v,.22,b],.16);
          pole('timber',[s*w,.335,a],[s*v,.335,b],.11);
        }
      }
      for(const z of [-.51,.3])box('plank',0,.29,z,.94,.085,.29);
      pole('plank',[-.7,.34,-.14],[.83,.4,.43],.045);
    },angle);
  }
  asset(fishing,'Rietkragen en waterlelies',0,0,0,({pole,stamp,blob})=>{
    for(let i=0;i<240;i++) {
      const x=51+spread(35),z=-5+spread(27),r=ellipse(x,z,...pond,18,14);
      if(r>.99||r<.48||x<51&&Math.abs(z+5)<4)continue;
      if(r>.84)for(let k=0;k<6;k++) {
        const dx=spread(.63),dz=spread(.61);
        pole(k%3?'leaf':'lime',[x+dx,-.17,z+dz],[x+dx+spread(.43),.44+rand()*.88,z+dz+spread(.43)],.025);
      }
      else if(Math.sin(x*.72+z*.62)>.35) {
        const s=.2+rand()*.25;
        stamp(poleGeo,'lime',x,.029,z,s,.044,s);
        if(i%5===0)blob('pink',x,.11,z,.13,.09,.13);
      }
    }
  },0,false);

  const boardwalks=[
    [[5.45,32.65,1.26],[7.2,32.7,1.22],[9,33,1.09],[12,37,1.19],[20,37,1.17],[24,40,1.35]],
    [[24,40,1.35],[23,34,1.28],[25,31,1.29],[30,29,1.35],[37,28,1.37],[40,26,1.35],[40,24,1.37]],
    [[24,40,1.35],[29,43,1.38],[31,48,1.34],[35,52,1.33],[39,52,1.35]],
    [[29,43,1.38],[36,43,1.4],[40,45,1.42],[47,45,1.52],[50,44,1.68]],
  ];
  boardwalks.forEach((p,i)=>boardwalk(mangrove,'Vlonder op palen · '+(i+1),p,1.6));
  route(mangrove,'Droog pad naar de ruïne',[[50,44],[53,44],[56,44.5],[58,45]],1.6);
  terrace(mangrove,'Verhoogd stenen ruïneplatform',58,38,7.3,6.7,3.12,'lightStone');
  asset(mangrove,'Verweerde zuilen rond de open kern',58,3.12,38,({box,rock,stamp,blob,pole})=>{
    for(let i=0;i<44;i++) {
      const a=i/44*6.283;
      const x=Math.cos(a)*6.35,z=Math.sin(a)*5.77;
      if(z>4.5&&Math.abs(x)<2)continue;
      rock(i%3?'stone':'lightStone',x,.27,z,.61,.43,.65);
      if(i%4===0)blob('leaf',x,.58,z,.64,.17,.45);
      if(i%4===1) {
        const h=1.6+rand()*2.55;
        box('lightStone',x,.18,z,.94,.34,.92);
        for(let y=.45;y<h;y+=.4)box(y%3?'stone':'lightStone',x+spread(.07),y,z,.66,.42,.67,spread(.08),spread(.25));
        box('lightStone',x,h-.04,z,.83,.25,.83);
        if(i%8===1)for(let j=0;j<8;j++)blob('fern',x+.37+spread(.19),h-j*.26,z+spread(.52),.19,.22,.19);
      }
    }
    for(let i=0;i<26;i++) {
      const a=i/26*6.28;
      box(i%3?'cobble':'stone',Math.cos(a)*2.1,.07,Math.sin(a)*2.1,.5,.18,.47,0,-a);
    }
    for(let i=0;i<26;i++) {
      const x=spread(9),z=spread(7);
      if(Math.hypot(x,z)>2.6)rock(i%3?'stone':'leaf',x,.14,z,.32+rand()*.37,.21,.33);
    }
    for(const [x,z,h] of [[-4,-3,2],[-2,-4,1.5],[1,-5,2.7]]) {
      pole('fern',[x,.16,z],[x,h,z],.1);
      for(let i=0;i<6;i++)blob(i%3?'leaf':'lime',x+spread(.9),h*.6+spread(h*.57),z+spread(.83),.25,.25,.24);
    }
  });
  steps(mangrove,'Stenen toegangstrap naar de ronde kern',[58,elevation(58,46),46],[58,3.17,43.6],2.08);
  asset(mangrove,'Mangrovewortels, boomkruinen en modderbanken',0,0,0,tools=>{
    const {pole,blob,rock}=tools;
    for(let i=0;i<225;i++) {
      const x=44+spread(65),z=40+spread(32);
      if(z>53||!swamp(x,z)||shore(x,z)<-.35||ellipse(x,z,58,39,12,10)<1||
        boardwalks.some(p=>distance(x,z,p)<1.65))continue;
      const base=elevation(x,z);
      if(rand()<.4) {
        const h=1.3+rand()*2.9;
        for(let j=0;j<7;j++) {
          const a=j*.898+rand()*.3,r=.7+rand()*h*.43;
          const dx=Math.cos(a)*r,dz=Math.sin(a)*r;
          const knee=[x+dx*.44,base+h*.25,z+dz*.44];
          pole('timber',[x,base+h*.53,z],knee,h*.047);
          pole('timber',knee,[x+dx,elevation(x+dx,z+dz)-.12,z+dz],h*.041);
        }
        pole('timber',[x,base,z],[x+.23,base+h,z-.19],h*.068);
        for(let k=0;k<8;k++) {
          const px=spread(h),pz=spread(h);
          pole('timber',[x,base+h*.65,z],[x+px,base+h,z+pz],h*.023);
          blob(k%3?'leaf':'lime',x+px,base+h+spread(.61),z+pz,h*.37,h*.19,h*.31);
        }
      } else {
        rock(0x706548,x,base-.12,z,.61,.3,.75);
        fern(tools,x,base,z,.56);
      }
    }
  },0,false);

  // The park's original oak geometry is shared across individually editable trees.
  const oakTemplate=new T.Group();
  buildOak({model:oakTemplate,park:true});
  oakTemplate.updateMatrixWorld(true);
  const oakParts=new Map(), oakSourceGeometries=new Set();
  oakTemplate.traverse(object=>{
    if(!object.isMesh)return;
    const {geometry,material}=object;
    oakSourceGeometries.add(geometry);
    if(!oakParts.has(material))oakParts.set(material,[]);
    const parts=oakParts.get(material);
    if(object.isInstancedMesh) {
      const matrix=new T.Matrix4();
      for(let i=0;i<object.count;i++) {
        object.getMatrixAt(i,matrix);
        parts.push(geometry.clone().applyMatrix4(matrix.premultiply(object.matrixWorld)));
      }
    } else {
      parts.push(geometry.clone().applyMatrix4(object.matrixWorld));
    }
  });
  const oakMeshes=[...oakParts].map(([material,parts])=>{
    const geometry=mergeGeometries(parts);
    parts.forEach(part=>part.dispose());
    return {material,geometry};
  });
  oakSourceGeometries.forEach(geometry=>geometry.dispose());
  const treeSites=[
    [jungle,18,-39,.86],[jungle,38,-42,.68],[jungle,70,-31,.74],
    [village,-14,-15,.56],[farm,-52,36,.61],[farm,-60,2,.82],
    [fishing,69,-18,.61],[mangrove,64,35,.68],
  ];
  treeSites.forEach(([parent,x,z,size],i)=>{
    const tree=new T.Group();
    tree.name='Zomereik '+(i+1)+' · Stadspark';
    tree.userData.worldObject=true;
    tree.position.set(x,elevation(x,z)-.06,z);
    tree.scale.setScalar(size);
    tree.rotation.y=i*2.399;
    tree.userData.walkBoxes=[[0,.75,0,1.15,1.5,1.15,0]];
    parent.add(tree);
    oakMeshes.forEach(({material,geometry},index)=>{
      const part=mesh(tree,geometry,material,index?'Gelobde eikenbladeren':'Stam, wortels en takken');
      part.castShadow=true;
      part.userData.worldCastsShadow=true;
    });
  });
  animationTracks.push(...animatePondFrog(fishing,elevation));

  const lanterns=addValleyLanterns(basin,elevation,(x,z)=>pathClear(x,z,.43)&&
    plots.every(clear=>clear(x,z,.68))&&shore(x,z)>1.35);
  for(const pole of lanterns.children)reservePlot(pole.position.x,pole.position.z,.64,.64,0);
  addValleyShrubs(basin,shrubs.filter(([x,y,z,size])=>lanterns.children.every(pole=>
    Math.hypot(pole.position.x-x,pole.position.z-z)>size*.63+.52)));
  const grasses=new T.Group();
  grasses.name='HD-gras · gazons en oevers';
  grasses.userData.worldArea=true;
  basin.add(grasses);
  const grassRoads=walkingRoutes.flatMap(({width,line})=>{
    const segments=[];
    for(let i=1;i<line.length;i++){
      const [x,z]=line[i-1],[u,v]=line[i];
      if(x===u&&z===v)continue;
      segments.push({line:[line[i-1],line[i]],clearance:width*.5+.32,
        x:Math.min(x,u),z:Math.min(z,v),u:Math.max(x,u),v:Math.max(z,v)});
    }
    return segments;
  });
  addValleyGrass(grasses,terrain,(x,z)=>{
    const edge=shore(x,z);
    if(edge<.53||(x<-28&&z<-13)||swamp(x,z)||ellipse(x,z,-6,1,9.7,7.8)<1)return '';
    if(!plots.every(clear=>clear(x,z,.39))
      ||pens.some(([,a,b])=>Math.abs(x-a)<4.8&&Math.abs(z-b)<3.75)
      ||crops.some(([a,b,rx,rz])=>ellipse(x,z,a,b,rx+.55,rz+.55)<1))return '';
    if(grassRoads.some(segment=>{
      const r=segment.clearance;
      return x>segment.x-r&&x<segment.u+r&&z>segment.z-r&&z<segment.v+r&&distance(x,z,segment.line)<r;
    }))return '';
    return edge<2.7?'bank':'lawn';
  });

  const current=asset(basin,'Lichte stromingslijnen op de rivier',0,.038,0,({blob})=>{
    for(let i=0;i<225;i++) {
      const a=i/225*6.283,r=1.19+spread(.29),x=-6+25*r*Math.cos(a),z=-2+26*r*Math.sin(a);
      if(shore(x,z)>-1||Math.abs(z-2)<2.5&&x>15||Math.abs(x-4.5)<2&&z>18)continue;
      blob(i%12?'crystal':'foam',x,0,z,.13+rand()*.13,.012,.07+rand()*.28);
    }
  },0,false);
  const palmAccent=baseAsset(village,'Wuigende palm naast het plein',-11,-7,tools=>palm(tools,0,0,0,3.1,-.7));
  function motion(assetNode) {
    const animationNode=new T.Group();
    animationNode.name=assetNode.name+' — beweging';
    animationNode.add(...assetNode.children.slice());
    assetNode.add(animationNode);
    return animationNode.uuid;
  }
  const loopTimes=Array.from({length:WORLD_LOOP+1},(_,i)=>i);
  const repeat=samples=>loopTimes.map(i=>samples[i%4]);
  const rotations=(axis,angles)=>angles.flatMap(a=>new T.Quaternion().setFromAxisAngle(axis,a).toArray());
  const clip=new T.AnimationClip('Dieren, stromend water en tropische bries',WORLD_LOOP,[
    ...animationTracks,
    new T.VectorKeyframeTrack(motion(foam)+'.position',loopTimes,repeat([0,.02,.38,.16]).flatMap(z=>[0,0,z])),
    new T.QuaternionKeyframeTrack(motion(current)+'.quaternion',loopTimes,rotations(up,repeat([0,.004,.008,.004]))),
    new T.QuaternionKeyframeTrack(motion(palmAccent)+'.quaternion',loopTimes,rotations(new T.Vector3(0,0,1),repeat([0,.027,0,-.021]))),
  ]);

  for(const geo of [boxGeo,rockGeo,softGeo,poleGeo,coneGeo,diskGeo,leafGeo])geo.dispose();
  return clip;
}
