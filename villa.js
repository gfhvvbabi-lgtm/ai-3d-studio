import * as T from 'three';
export function buildVilla({model,scene,renderer,boxBatches}){
const materials=new Map();function mat(c){if(!materials.has(c))materials.set(c,new T.MeshStandardMaterial({color:c,roughness:.82}));return materials.get(c)}function mesh(g,c,x,y,z){const m=new T.Mesh(g,mat(c));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;model.add(m);return m}function box(x,y,z,w,h,d,c){return mesh(new T.BoxGeometry(w,h,d),c,x,y,z)}function ball(x,y,z,r,c){return mesh(new T.SphereGeometry(r,16,12),c,x,y,z)}function cyl(x,y,z,r,h,c){return mesh(new T.CylinderGeometry(r,r,h,12),c,x,y,z)}
box(0,-.22,1,13,.44,15,0x776b56);box(0,.015,1,12.8,.08,14.8,0x73984b);
box(0,1.6,-1.7,7,3.2,5,0xf3e7d2);box(0,.13,-1.7,7.2,.26,5.2,0x9b9388);
const roofShape=new T.Shape();roofShape.moveTo(-3.85,0);roofShape.lineTo(0,2);roofShape.lineTo(3.85,0);roofShape.closePath();mesh(new T.ExtrudeGeometry(roofShape,{depth:5.7,bevelEnabled:false}),0x514b49,0,3.2,-4.55);
for(let i=0;i<2;i++){let s=i?1:-1;const r=box(s*1.93,4.22,-1.7,4.38,.16,5.85,0x504b4a);r.rotation.z=-s*Math.atan2(2,3.85)}
box(2.2,4.25,-2.8,.65,1.9,.65,0xa46e58);box(2.2,5.23,-2.8,.82,.16,.82,0x45413e);
function windowAt(x,y,z,rot=0){const group=new T.Group();const parts=[[0,0,0,1.65,1.45,.13,0x564c43],[0,0,.08,1.43,1.23,.06,0x699eaf],[0,0,.13,.075,1.25,.06,0xfff3df],[0,0,.13,1.45,.075,.06,0xfff3df],[0,-.77,.12,1.8,.12,.3,0xe2d6c1]];for(const [a,b,c,w,h,d,col] of parts){const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat(col));m.position.set(a,b,c);m.castShadow=true;group.add(m)}group.position.set(x,y,z);group.rotation.y=rot;model.add(group)}
windowAt(-2.2,1.85,.85);windowAt(2.2,1.85,.85);windowAt(3.54,1.85,-1.6,Math.PI/2);windowAt(-3.54,1.85,-1.6,-Math.PI/2);
box(0,1.13,.86,1.35,2.26,.15,0x5b4534);box(0,1.13,.96,1.12,2.06,.08,0x36726d);ball(.4,1.05,1.04,.065,0xe8c06a);box(0,.12,1.25,2,.24,.9,0xc3b7a3);
for(let i=0;i<9;i++)box(0,.075,1.85+i*.72,1.45,.12,.61,0xd7c9b3);
for(const s of [-1,1]){box(s*3.1,.07,2.1,3.1,.12,1.25,0x654b39);for(let i=0;i<12;i++){const x=s*(1.75+(i%6)*.49),z=1.75+Math.floor(i/6)*.65;cyl(x,.24,z,.035,.35,0x3e713b);ball(x,.42,z,.14,[0xf6c84c,0xe47b8e,0xb38cdd][i%3]);ball(x,.47,z,.06,0xffe6a1)}for(let i=0;i<5;i++)ball(s*(1.4+i*.87),.48,7.1,.47,0x3c693e)}
for(const [x,z] of [[-5,4.8],[5,-3.6]]){cyl(x,1.1,z,.17,2.2,0x76513a);for(let i=0;i<7;i++){const a=i*2.4;ball(x+Math.cos(a)*.55,2.5+(i%3)*.35,z+Math.sin(a)*.55,.8,[0x527f43,0x699c4b,0x3d713d][i%3])}}
for(const s of [-1,1]){for(let i=0;i<8;i++){const z=1.1+i*.9;box(s*6,.55,z,.13,1,.13,0xf0e4ce)}for(const y of [.35,.8])box(s*6,y,4.25,.09,.13,6.4,0xf0e4ce)}
box(3.5,.4,4.5,1.8,.13,.55,0xa97545);box(3.5,.78,4.76,1.8,.55,.12,0xa97545);for(const x of [2.8,4.2])box(x,.2,4.5,.12,.4,.45,0x444444);
for(const s of [-1,1]){cyl(s*1.05,.45,5.4,.07,.8,0x444444);box(s*1.05,.9,5.4,.22,.25,.22,0xffe5a0)}

// Architectural detail pass
function detailBox(name,x,y,z,w,h,d,color,rotation=0){
  if(boxBatches) boxBatches.add(name,mat(color),w,h,d,x,y,z,rotation);
  else box(x,y,z,w,h,d,color).rotation.z=rotation;
}
for(let row=0;row<15;row++){const y=.25+row*.195;for(let i=0;i<27;i++){const x=-3.38+i*.255+(row%2)*.12;if(x>3.4)continue;if(Math.abs(x)<.72&&y<2.3)continue;if((Math.abs(x-2.2)<.91||Math.abs(x+2.2)<.91)&&y>1.02&&y<2.65)continue;detailBox("Gevelstenen",x,y,.815,.24,.18,.045,[0xe0c9ad,0xe9d5bd,0xd7bda0,0xe5cfb6][(i+row*3)%4]);}}
for(const s of [-1,1]){for(let row=0;row<12;row++){for(let j=0;j<20;j++){const x=s*(.12+row*.32),z=-4.48+j*.29;detailBox("Dakpannen",x,5.40-Math.abs(x)*2/3.85,z,.37,.075,.275,[0x46474a,0x535458,0x5d5d60][(row+j)%3],-s*Math.atan2(2,3.85))}}}
boxBatches?.attachTo(model);
for(let i=0;i<24;i++){const x=-3.45+i*.3;box(x,3.16,.89,.12,.19,.27,0xf5eee0)}
let seed=1729;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
const grassGeo=new T.BufferGeometry();const vertices=[];for(let i=0;i<22000;i++){const x=rand()*12.5-6.25,z=rand()*14.5-6.25;if(Math.abs(x)<3.65&&z<1.4&&z>-4.5||Math.abs(x)<.83&&z>1.3||Math.abs(x)>1.5&&Math.abs(x)<4.8&&z>1.4&&z<2.8)continue;const h=.045+rand()*.12,w=.018+rand()*.015;vertices.push(x-w,.06,z,x+w,.06,z,x+.04*(rand()-.5),.06+h,z+.035)}grassGeo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));grassGeo.computeVertexNormals();grassGeo.setAttribute("uv",new T.Float32BufferAttribute(new Float32Array(vertices.length/3*2),2));const grass=new T.Mesh(grassGeo,new T.MeshStandardMaterial({color:0x547b35,side:T.DoubleSide,roughness:1}));grass.receiveShadow=true;model.add(grass);
for(const [x,z] of [[-5,4.8],[5,-3.6]]){for(let i=0;i<28;i++){const a=rand()*Math.PI*2,r=rand()*.95;ball(x+Math.cos(a)*r,2.4+rand()*1.25,z+Math.sin(a)*r,.19+rand()*.32,[0x476c32,0x64843c,0x78974b][i%3])}}
for(const s of [-1,1]){for(let i=0;i<12;i++){const x=s*(1.75+(i%6)*.49),z=1.75+Math.floor(i/6)*.65;for(let p=0;p<5;p++){const a=p*Math.PI*2/5;ball(x+Math.cos(a)*.12,.47,z+Math.sin(a)*.12,.075,[0xf6c84c,0xe47b8e,0xb38cdd][i%3])}}}
for(let i=0;i<9;i++){for(const s of [-1,1])box(s*.78,.10,1.85+i*.72,.12,.16,.68,0x9a8b76)}
for(const x of [-2.2,2.2]){box(x,.97,.99,1.85,.22,.38,0x70523b);for(let i=0;i<8;i++)ball(x-.75+i*.21,1.16,1.05,.13,i%2?0x9e3952:0x53763c)}


// Procedural surface detail, no external texture downloads
function surfaceTexture(base,kind){const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d');ctx.fillStyle=base;ctx.fillRect(0,0,256,256);for(let i=0;i<18000;i++){const v=rand();ctx.fillStyle=v>.5?'rgba(255,255,255,.09)':'rgba(0,0,0,.09)';ctx.fillRect(rand()*256,rand()*256,kind==='wood'?2:1+rand()*3,kind==='wood'?10+rand()*45:1+rand()*3)}const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t}
for(const [col,m] of materials){if([0xe0c9ad,0xe9d5bd,0xd7bda0,0xe5cfb6,0x46474a,0x535458,0x5d5d60,0xd7c9b3,0xa97545,0x76513a].includes(col)){m.map=surfaceTexture('#dddddd',col===0xa97545||col===0x76513a?'wood':'stone');m.bumpMap=m.map;m.bumpScale=.035;m.needsUpdate=true}}
const envScene=new T.Scene();envScene.background=new T.Color(0x9ab8ce);for(const [x,y,z,w,h,col] of [[0,7,0,12,12,0xfff5df],[-6,2,0,4,8,0xc3e0ff],[0,-5,0,15,15,0x71834d]]){const p=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:col,side:T.DoubleSide}));p.position.set(x,y,z);p.lookAt(0,0,0);envScene.add(p)}const pmrem=new T.PMREMGenerator(renderer);const env=pmrem.fromScene(envScene,.06);scene.environment=env.texture;scene.environmentIntensity=.35;pmrem.dispose();const glass=materials.get(0x699eaf);glass.metalness=.65;glass.roughness=.12;glass.envMapIntensity=1.1;
for(const [x,z] of [[-5,4.8],[5,-3.6]]){const old=model.children.filter(m=>m.isMesh&&m.geometry.type==='SphereGeometry'&&Math.abs(m.position.x-x)<1.5&&Math.abs(m.position.z-z)<1.5&&m.position.y>1.8);old.forEach(m=>model.remove(m));const leafGeo=new T.IcosahedronGeometry(.15,0);const leafMat=new T.MeshStandardMaterial({color:0xffffff,roughness:.9});const leaves=new T.InstancedMesh(leafGeo,leafMat,2200);const dummy=new T.Object3D();for(let i=0;i<2200;i++){const a=rand()*Math.PI*2,u=rand()*2-1,r=Math.cbrt(rand())*1.25;dummy.position.set(x+Math.cos(a)*Math.sqrt(1-u*u)*r,2.85+u*r,z+Math.sin(a)*Math.sqrt(1-u*u)*r);dummy.rotation.set(rand()*6,rand()*6,rand()*6);dummy.scale.set(.6+rand(),.5+rand(),.7+rand());dummy.updateMatrix();leaves.setMatrixAt(i,dummy.matrix);leaves.setColorAt(i,new T.Color().setHSL(.23+rand()*.07,.4+rand()*.22,.12+rand()*.16))}leaves.castShadow=true;leaves.receiveShadow=true;model.add(leaves)}


return ()=>{scene.environment=null;env.dispose();envScene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})};
}