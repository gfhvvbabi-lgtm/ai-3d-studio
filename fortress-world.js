import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { prepareValleySurfaces, surfaceUV, valleySurface } from './tropical-surfaces.js';

export const prepareFortress = prepareValleySurfaces;
export const fortressArrival = [0, 40];
export const fortressPortal = [0, 43];

const radius = (x,z) => Math.hypot(x/40,z/29);
const hills = [
  [-56,-35,15,12,16], [-28,-45,15,11,14], [27,-44,17,12,17],
  [58,-30,14,14,18], [63,2,12,15,12], [50,32,14,16,19],
  [3,49,11,8,7], [-51,34,19,15,16], [-66,4,10,14,13],
];
const smooth = T.MathUtils.smoothstep;
function rawHeight(x,z) {
  const rim = radius(x,z) + .043*Math.sin(x*.29)*Math.cos(z*.32);
  let y=2.6+.38*Math.sin(x*.23+z*.13)+.29*Math.cos(z*.35-x*.07);
  y+=11.7*smooth(rim,.92,1.08)*(1-smooth(rim,1.15,1.46));
  for (const [cx,cz,w,d,h] of hills) {
    const s=Math.hypot((x-cx)/w,(z-cz)/d)+.075*Math.sin(x*.43+z*.23);
    const slope=1-smooth(s,.23,1.25);
    y+=h*slope+.64*Math.sin(s*26)*smooth(s,.25,.58)*(1-smooth(s,.8,1.24));
  }
  return y;
}

const roads = [
  ['Zuidelijke toegangsweg',3.3,[[0,51],[0,43],[0,38],[-6,34],[-7,29],[0,24],[0,14],[0,8]]],
  ['Westelijke pas',2.8,[[-73,13],[-60,14],[-51,10],[-45,6],[-42,2],[-38,-4],[-33,-7],[-26,-6],[-19,0],[-8,4],[0,8]]],
  ['Oostelijke pas',2.8,[[73,13],[60,14],[51,10],[45,6],[42,2],[38,-4],[33,-7],[26,-5],[21,1],[9,4],[0,8]]],
  ['Buitenring',2.1,[[-51,10],[-53,-7],[-62,-18],[-68,-33],[-63,-46],[-45,-44],[-38,-34],[-21,-38],[0,-43],[19,-37],[37,-37],[48,-41],[65,-41],[68,-25],[61,-9],[51,10],[61,22],[64,39],[53,48],[32,47],[18,37],[0,38],[-21,38],[-34,47],[-59,48],[-68,35],[-65,23],[-51,10]]],
  ['Klimpad naar de stenen boog',2.1,[[61,-9],[69,-19],[68,-27],[58,-32],[50,-33],[53,-27],[58,-27]]],
  ['Klimpad naar het ronde plateau',2.1,[[64,39],[60,44],[45,43],[39,34],[43,26],[52,24],[55,29],[50,32]]],
  ['Pad langs de kristallen',2.1,[[-68,-33],[-66,-38],[-60,-42],[-50,-41],[-49,-35],[-56,-35]]],
  ['Pad naar de grotingang',2.5,[[0,8],[9,4],[15,-4],[19,-15],[17,-20]]],
  ['Pad naar de bleke boom',2.1,[[18,37],[16,47],[11,50],[6,49]]],
];

function group(parent,name,area=false) {
  const node=new T.Group();
  node.name=name;node.userData[area?'worldArea':'worldObject']=true;
  parent.add(node);
  return node;
}

export function buildFortress(model) {
  model.userData.tropicalWorld=true;
  const sites=roads.map(([name,width,points])=>{
    const route=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)));
    const samples=route.getSpacedPoints(Math.ceil(route.getLength()*2));
    const heights=samples.map(p=>rawHeight(p.x,p.z));
    for(let i=0;i<60;i++)for(let j=1;j<heights.length-1;j++){
      heights[j]=T.MathUtils.clamp(heights[j],heights[j-1]-.23,heights[j-1]+.23);
      heights[j]=T.MathUtils.lerp(heights[j],heights[j+1],.12);
    }
    samples.forEach((p,i)=>{p.y=heights[i]});
    return {name,width,samples};
  });
  const tileSize=5, cells=new Map();
  const tileKey=(x,z)=>Math.floor(x/tileSize)+100*Math.floor(z/tileSize);
  for(const {width,samples} of sites)for(const p of samples){
    const influence=width*.5+3.1;
    for(let x=Math.floor((p.x-influence)/tileSize);x<=Math.floor((p.x+influence)/tileSize);x++){
      for(let z=Math.floor((p.z-influence)/tileSize);z<=Math.floor((p.z+influence)/tileSize);z++){
        const key=x+100*z;
        if(!cells.has(key))cells.set(key,[]);
        cells.get(key).push({p,width});
      }
    }
  }
  function nearest(x,z){
    let best=Infinity, sample;
    for(const entry of cells.get(tileKey(x,z))??[]){
      const dist=(x-entry.p.x)**2+(z-entry.p.z)**2;
      if(dist<best){best=dist;sample=entry;}
    }
    return {d:Math.sqrt(best),sample};
  }
  function ground(x,z){
    const {d,sample}=nearest(x,z);
    const raw=rawHeight(x,z);
    return sample?T.MathUtils.lerp(sample.p.y,raw,smooth(d,sample.width*.34,sample.width*.5+3)):raw;
  }

  const materials={
    earth:new T.MeshStandardMaterial({name:'Warme aarde',vertexColors:true,roughness:1,...valleySurface('dirt')}),
    path:new T.MeshStandardMaterial({name:'Lichte zandsteen en stof',color:0xe9ba80,roughness:1,...valleySurface('dirt')}),
    stone:new T.MeshStandardMaterial({name:'Verweerde zandsteen',color:0xaa9273,roughness:1,...valleySurface('stone')}),
    cap:new T.MeshStandardMaterial({name:'Lichte randstenen',color:0xc2b08b,roughness:1,...valleySurface('lightStone')}),
    paving:new T.MeshStandardMaterial({name:'Oude kasseien',color:0xbb976a,roughness:1,...valleySurface('cobble')}),
    dark:new T.MeshStandardMaterial({name:'Donkere grotsteen',color:0x58413b,roughness:1,...valleySurface('dark')}),
    bark:new T.MeshStandardMaterial({name:'Schors',color:0x785633,roughness:1,...valleySurface('timber')}),
    bone:new T.MeshStandardMaterial({name:'Verbleekt hout',color:0xc7b397,roughness:1,...valleySurface('timber')}),
    palm:new T.MeshStandardMaterial({name:'Oker-olijfkleurige bladeren',color:0x83902b,side:T.DoubleSide}),
    scrub:new T.MeshStandardMaterial({name:'Droge struiken',color:0x666d25}),
    red:new T.MeshStandardMaterial({name:'Rode bloesem',color:0xb54322}),
    water:new T.MeshStandardMaterial({name:'Turquoise water',color:0x238f85,roughness:.31,metalness:.08}),
    blue:new T.MeshStandardMaterial({name:'Turquoise kristal',color:0x61e5e2,emissive:0x169eaa,emissiveIntensity:.7,roughness:.24}),
    violet:new T.MeshStandardMaterial({name:'Paarse kristallen',color:0xdd64df,emissive:0xb23bba,emissiveIntensity:.55,roughness:.29}),
  };
  const textured={stone:'stone',cap:'lightStone',paving:'cobble',dark:'dark',bark:'timber',bone:'timber'};
  const terrain=group(model,'Reliëf en wegen',true);
  const unitScale=new T.Vector3(1,1,1);
  const geometry=new T.PlaneGeometry(150,104,300,208).rotateX(-Math.PI/2);
  const pos=geometry.attributes.position;
  const earth=new T.Color(0xae7447),ochre=new T.Color(0xcba365),rockColor=new T.Color(0x875741);
  const grass=new T.Color(0x8c803e), color=new T.Color();
  const colors=[];
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i),y=ground(x,z);
    pos.setY(i,y);
    geometry.attributes.uv.setXY(i,x/5,z/5);
    const grade=Math.hypot(ground(x+.3,z)-ground(x-.3,z),ground(x,z+.3)-ground(x,z-.3))/.6;
    const variation=.5+.24*Math.sin(x*.66+z*.41)+.21*Math.cos(z*.74-x*.35);
    color.copy(earth).lerp(ochre,variation).lerp(rockColor,smooth(grade,.55,2.3)*.84);
    if(radius(x,z)>1.05)color.lerp(grass,.42*smooth(Math.sin(x*.43-z*.49),-.2,.8)*(1-smooth(grade,.5,1.1)));
    colors.push(color.r,color.g,color.b);
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  const land=new T.Mesh(geometry,materials.earth);
  land.name='Kloof, plateaus en rotswanden';land.receiveShadow=true;
  land.userData.walkSurface=true;
  terrain.add(land);
  for(const {name,width,samples} of sites){
    const geo=new T.PlaneGeometry(1,1,1,samples.length-1);
    const vertices=geo.attributes.position;
    for(let i=0;i<samples.length;i++){
      const p=samples[i],a=samples[Math.max(0,i-1)],b=samples[Math.min(samples.length-1,i+1)];
      const length=Math.hypot(b.x-a.x,b.z-a.z)||1;
      for(let side=0;side<2;side++){
        const lateral=(side-.5)*width*(1+.09*Math.sin(i*1.17));
        const x=p.x+(b.z-a.z)/length*lateral,z=p.z-(b.x-a.x)/length*lateral;
        vertices.setXYZ(i*2+side,x,ground(x,z)+.13,z);
        geo.attributes.uv.setXY(i*2+side,side,i*.21);
      }
    }
    geo.computeVertexNormals();
    const road=new T.Mesh(geo,materials.path);
    road.name=name;road.receiveShadow=true;road.userData.worldObject=true;
    terrain.add(road);
  }
  let seed=3819;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const scatter=(n)=>(random()-.5)*n;
  const cube=new T.BoxGeometry(1,1,1), rock=new T.IcosahedronGeometry(1,0),
    crystal=new T.CylinderGeometry(.63,1,1,5), trunk=new T.CylinderGeometry(.63,1,1,6),
    leaf=new T.SphereGeometry(1,6,3);
  const frond=new T.BufferGeometry();
  frond.setAttribute('position',new T.Float32BufferAttribute([0,0,0,.7,.41,-.24,.88,.57,0,.7,.41,.24,1.65,-.32,0],3));
  frond.setAttribute('uv',new T.Float32BufferAttribute([0,.5,.5,0,.5,.5,.5,1,1,.5],2));
  frond.setIndex([0,2,1,0,3,2,1,2,4,2,3,4]);frond.computeVertexNormals();
  function batch(parent,build) {
    const byMaterial=new Map();
    const matrix=new T.Matrix4(), position=new T.Vector3(), scale=new T.Vector3(), rotation=new T.Quaternion(), euler=new T.Euler();
    function part(key,shape,x,y,z,w,h,d,yaw=0,tilt=0) {
      position.set(x,y,z);scale.set(w,h,d);
      rotation.setFromEuler(euler.set(0,yaw,tilt,'YXZ'));
      return stamp(key,shape);
    }
    function stamp(key,shape){
      const geo=shape.index?shape.toNonIndexed():shape.clone();
      geo.scale(scale.x,scale.y,scale.z);
      if(textured[key])surfaceUV(geo,textured[key]);
      matrix.compose(position,rotation,unitScale);
      geo.applyMatrix4(matrix);
      if(!byMaterial.has(key))byMaterial.set(key,[]);
      byMaterial.get(key).push(geo);
    }
    function beam(key,a,b,r){
      position.fromArray(a);const tip=new T.Vector3().fromArray(b);
      const axis=tip.clone().sub(position);
      position.lerp(tip,.5);scale.set(r,axis.length(),r);
      rotation.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
      stamp(key,trunk);
    }
    const box=(key,...args)=>part(key,cube,...args);
    const obstacle=(...args)=>(parent.userData.walkBoxes??=[]).push(args);
    build({part,box,beam,obstacle});
    for(const [key,items] of byMaterial){
      const mesh=new T.Mesh(mergeGeometries(items),materials[key]);
      mesh.name=materials[key].name;mesh.receiveShadow=true;mesh.castShadow=key!=='water';
      mesh.userData.worldCastsShadow=mesh.castShadow;
      parent.add(mesh);
      items.forEach(item=>item.dispose());
    }
  }
  batch(group(terrain,'Gelaagde rotsformaties langs de kraterrand'),({part})=>{
    for(let i=0;i<164;i++){
      const a=i/164*Math.PI*2;
      const r=1.025+scatter(.037);
      const x=Math.cos(a)*40*r,z=Math.sin(a)*29*r;
      if(nearest(x,z).d<3.8)continue;
      const y=ground(x,z);
      for(let j=0;j<3;j++){
        const spread=.025*j;
        part(j===2?'stone':'dark',rock,x-x*spread,y-j*1.67-.62,z-z*spread,
          1.03+random()*.71,1.35+random()*.82,.94+random()*.72,-a,scatter(.25));
      }
    }
  });
  const fort=group(model,'Ruïnevesting in de krater',true);
  const wall=group(fort,'Ringmuur met drie poorten');
  batch(wall,({box,obstacle})=>{
    const total=104;
    for(let i=0;i<total;i++){
      const a=i/total*Math.PI*2;
      const x=Math.cos(a)*33,z=Math.sin(a)*23;
      if((z>0&&Math.abs(x)<2.4)||(Math.abs(x)>30&&Math.abs(z+6)<2.9))continue;
      const y=ground(x,z), yaw=Math.atan2(-23*Math.cos(a),-33*Math.sin(a));
      const rows=3+Math.floor(random()*2);
      for(let j=0;j<rows;j++)box(j===rows-1?'cap':'stone',x,y+j*.63+.13,z,1.92,.68,1.05,yaw);
      obstacle(x,y+rows*.28,z,1.92,rows*.72,1.05,yaw);
      if(i%5===0)box('cap',x,y+rows*.63+.22,z,1.5,.51,1.38,yaw);
    }
    for(const [x,z] of [[-2.6,23],[2.6,23],[-32,-9],[-33,-3],[32,-9],[33,-3],[-24,16],[24,16],[-20,-18],[20,-18]]){
      const y=ground(x,z);
      for(let j=0;j<7;j++)box(j%3===0?'cap':'stone',x,y+.32+j*.58,z,j%3===0?2.45:2.05,.60,2.3);
      for(const dx of [-.77,.77])for(const dz of [-.77,.77])box('cap',x+dx,y+4.4,z+dz,.66,.58,.66);
      obstacle(x,y+2,z,2.3,4.5,2.3,0);
    }
  });
  const temple=group(fort,'Centrale tempel en stenen cirkel');
  batch(temple,({box,obstacle})=>{
    const y=3.1;
    box('stone',0,y-.48,-.5,12.5,1.25,10.6);
    box('paving',0,y+.34,-.5,11.8,.46,10);
    for(let i=0;i<21;i++){
      const a=i/21*Math.PI*2;
      box(i%2?'cap':'stone',Math.cos(a)*2.65,y+.76,Math.sin(a)*2.65-1,.85,.39,.61,-a+Math.PI*.5);
    }
    box('paving',0,y+.6,-1,2.4,.15,2.4,Math.PI*.25);
    for(const x of [-5,5])for(const z of [-4,3]){
      for(let h=0;h<3+Math.round(random()*2);h++)box(h%2?'stone':'cap',x,y+.62+h*.57,z,.86,.61,.92);
      obstacle(x,y+1.5,z,1,3,1,0);
    }
    for(let i=0;i<9;i++){
      const z=5+i*.35;
      box('cap',0,y+.52-i*.155,z,3.8,.26,.38);
    }
    for(const [x,z,w,d] of [[0,-5.7,12.5,.2],[-6.2,-.5,.25,10.6],[6.2,-.5,.25,10.6],[-4.2,4.8,4,.2],[4.2,4.8,4,.2]])obstacle(x,y,z,w,1.3,d,0);
  });
  // Only the cap and stairs of the temple are walkable. Columns remain obstacles.
  const deck=new T.Mesh(new T.PlaneGeometry(11.8,10).rotateX(-Math.PI/2),new T.MeshBasicMaterial({visible:false}));
  deck.visible=false;deck.position.set(0,3.67,-.5);deck.userData.walkSurface=true;temple.add(deck);
  const steps=new T.Mesh(new T.PlaneGeometry(3.75,3.4,1,9).rotateX(-Math.PI/2),deck.material);
  for(let i=0;i<steps.geometry.attributes.position.count;i++){
    const z=steps.geometry.attributes.position.getZ(i);
    steps.geometry.attributes.position.setY(i,T.MathUtils.lerp(3.72,ground(0,8), (z+1.7)/3.4));
  }
  steps.visible=false;steps.position.z=6.3;steps.userData.walkSurface=true;temple.add(steps);
  for(const [i,[x,z,w,d]] of [[-21,8,6,5],[-13,-11,6,4],[6,-13,6,4],[23,7,5,4],[-10,16,5,4],[23,-10,5,4]].entries()){
    const court=group(fort,'Verlaten binnenhof '+(i+1));
    batch(court,({box,obstacle,part})=>{
      const y=ground(x,z);
      box('paving',x,y+.09,z,w,.21,d);
      for(let j=0;j<11;j++){
        const tx=x+(j-5)*w/11;
        for(let l=0;l<1+Math.floor(random()*3);l++)box(l?'stone':'cap',tx,y+.19+l*.4,z-d*.48,w/11+.04,.44,.67);
        obstacle(tx,y+.33,z-d*.48,w/11,.85,.67,0);
      }
      for(const side of [-1,1])for(let j=0;j<8;j++){
        const tz=z+(j-4)*d/8;
        box(j%4?'stone':'cap',x+side*w*.5,y+.2+(j%4===0?.34:0),tz,.68,j%4?.63:1.27,d/8+.05);
        obstacle(x+side*w*.5,y+.35,tz,.68,.87,d/8,0);
      }
      for(let j=0;j<11;j++)part('stone',rock,x+scatter(w),y+.21,z+scatter(d),.32,.19,.28);
    });
  }
  batch(group(fort,'Turquoise voorraadbekken'),({box,obstacle})=>{
    const x=13,z=13,y=ground(x,z);
    box('dark',x,y+.16,z,4.9,.45,4.35);
    box('water',x,y+.42,z,3.8,.07,3.25);
    for(const side of [-1,1]){
      box('cap',x+side*2.15,y+.43,z,.55,.83,4.4);
      box('cap',x,y+.43,z+side*1.9,4.35,.83,.54);
    }
    obstacle(x,y+.4,z,4.9,.85,4.35,0);
  });
  function arch(parent,x,z,r,stoneKey){
    batch(parent,({box,obstacle})=>{
      const y=ground(x,z), shoulder=r*.97;
      for(const side of [-1,1]){
        for(let i=0;i<4;i++)box(i%2?'stone':stoneKey,x+side*r,y+shoulder*(i+.48)/4,z,.94,shoulder*.27,1.31);
        obstacle(x+side*r,y+shoulder*.5,z,1,shoulder,1.36,0);
      }
      for(let i=0;i<13;i++){
        const angle=(i+.5)*Math.PI/13;
        box(i%4?'stone':stoneKey,x+r*Math.cos(angle),y+shoulder+r*Math.sin(angle),z,r*.263,.89,1.34,0,angle-Math.PI/2);
      }
    });
  }
  const gate=group(model,'Rotsgrot en paarse kristallen',true);
  arch(group(gate,'Grotingang met stenen boog'),17,-20,2.45,'cap');
  batch(group(gate,'Schaduwrijke rotsholte'),({box,part,obstacle})=>{
    const y=ground(17,-20);
    box('dark',17,y+2.25,-23,5.9,5.5,.78);
    obstacle(17,y+2.25,-23,5.9,5.5,.78,0);
    for(const sign of [-1,1]){
      box('dark',17+sign*2.85,y+1.4,-21.55,1.1,3.4,3.4);
      for(let i=0;i<14;i++){
        const x=17+sign*(3+random()*3),z=-20+scatter(4);
        part('violet',crystal,x,ground(x,z)+.65,z,.25,.9+random()*2,.25,scatter(6),scatter(.45));
      }
    }
  });
  const highlands=group(model,'Hoge plateaus en heiligdommen',true);
  arch(group(highlands,'Vrijstaande boog op het noordoostplateau'),58,-27,2.45,'cap');
  batch(group(highlands,'Ingekerfde cirkels op het oostelijke plateau'),({box})=>{
    for(const size of [1.15,2,3.1])for(let i=0;i<32;i++){
      const a=i*Math.PI/16,x=50+size*Math.cos(a),z=32+size*Math.sin(a);
      box('cap',x,ground(x,z)+.05,z,size*.21,.13,.23,Math.PI/2-a);
    }
  });
  batch(group(highlands,'Kristalkam in het noordwesten'),({part,obstacle})=>{
    for(let i=0;i<30;i++){
      const x=-56+scatter(13),z=-35+scatter(10);
      if(nearest(x,z).d<1.6)continue;
      const y=ground(x,z),h=1.4+random()*5;
      part('dark',rock,x,y+h*.32,z,.95,h*.8,.92,scatter(6),scatter(.17));
      part('blue',crystal,x+.47,y+h*.48,z+.36,.28,h*.76,.33,scatter(6),scatter(.31));
      obstacle(x,y+h*.34,z,.96,h,.96,0);
    }
  });
  batch(group(highlands,'Bleke boom op de zuidkam'),({beam,part,obstacle})=>{
    const x=6,z=48,y=ground(x,z);
    const fork=[x+.45,y+3.1,z+.3];
    beam('bone',[x,y-.35,z],fork,.39);
    obstacle(x,y+1,z,.7,2,.7,0);
    for(let i=0;i<10;i++){
      const a=i*.628,dx=Math.cos(a),dz=Math.sin(a);
      const tip=[x+dx*(1.9+random()),y+3.7+random()*2,z+dz*(1.9+random())];
      beam('bone',fork,tip,.11);
      beam('bone',tip,[tip[0]+dx*.66,tip[1]+.91,tip[2]+dz*.55],.047);
      beam('bone',[x,y+.55,z],[x+dx*1.1,y-.2,z+dz*1.1],.09);
      part('violet',crystal,x+dx*1.35,y+.29,z+dz*1.32,.14,.55,.14,a,.2);
    }
  });
  const wild=group(model,'Palmen, rode bloesem en gelaagde rotsen',true);
  for(let tile=0;tile<12;tile++){
    const section=group(wild,'Begroeiing en stenen · vak '+(tile+1));
    batch(section,({part,beam,obstacle})=>{
      for(let i=0;i<139;i++){
        const x=-74+(tile%4+random())*37,z=-51+(Math.floor(tile/4)+random())*34;
        if(nearest(x,z).d<2.1 || (radius(x,z)<.69&&random()<.83) ||
           Math.hypot(x-fortressPortal[0],z-fortressPortal[1])<3.7)continue;
        const y=ground(x,z),s=.34+random()*.84;
        if(i%5===0&&radius(x,z)>.85){
          const h=1.55+s*1.92,tip=[x+s*.48,y+h,z+s*.18];
          beam('bark',[x,y-.17,z],tip,.14*s+.06);
          for(let j=0;j<8;j++)part('palm',frond,...tip,s,s,s,j*.785+scatter(.24),scatter(.28));
          obstacle(x,y+.85,z,.34,1.9,.34,0);
        }else if(i%4===0){
          part('scrub',leaf,x,y+.31,z,s,.65*s,s);
          for(let j=0;j<4;j++)part('red',leaf,x+scatter(s),y+.62*s,z+scatter(s),.56*s,.32*s,.5*s);
        }else{
          part(i%3?'stone':'dark',rock,x,y+.07,z,s*.82,s*.55,s*.8,scatter(6),scatter(.45));
        }
      }
    });
  }
}

