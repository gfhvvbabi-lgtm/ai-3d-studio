import * as T from 'three';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';

const vector=point=>new T.Vector3(...point);
const mix=T.MathUtils.lerp;
const clamp=T.MathUtils.clamp;
const green=new T.Color('#345319'), yellow=new T.Color('#779a34');
const blackGreen=new T.Color('#26311a'), cream=new T.Color('#bda977'), stripe=new T.Color('#332923');

function hash(x,y,z) {
  const value=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;
  return value-Math.floor(value);
}
function noise(x,y,z) {
  const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z);
  const smooth=t=>t*t*(3-2*t);
  const u=smooth(x-a),v=smooth(y-b),w=smooth(z-c);
  const layer=k=>mix(mix(hash(a,b,k),hash(a+1,b,k),u),
    mix(hash(a,b+1,k),hash(a+1,b+1,k),u),v);
  return mix(layer(c),layer(c+1),w);
}

function surfaceColor(point,normalHeight,color,band=false) {
  const {x,y,z}=point;
  const variation=noise(x*6,y*6,z*6)*0.7+noise(x*32,y*32,z*32)*0.3;
  color.copy(green).lerp(yellow,clamp((variation-0.18)*1.12,0,1));
  if(noise(x*22,y*22,z*22)>0.68)color.lerp(blackGreen,0.34);
  const edge=-0.16+0.07*Math.sin(z*3.6);
  if(band && Math.abs(normalHeight-edge)<0.145 && z<1.10){
    color.lerp(stripe,1-clamp((Math.abs(normalHeight-edge)-0.073)/0.072,0,1));
  }
  color.lerp(cream,clamp((edge-0.04-normalHeight)*2.1,0,0.93));
  color.multiplyScalar(0.76+variation*0.32);
}

function paintGeometry(geometry,sample,band=false) {
  const positions=geometry.attributes.position;
  const colors=[];
  const point=new T.Vector3(),shade=new T.Color();
  for(let i=0;i<positions.count;i++){
    point.fromBufferAttribute(positions,i);
    surfaceColor(point,sample(point),shade,band);
    colors.push(shade.r,shade.g,shade.b);
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return geometry;
}

function frogBody() {
  const stations=[
    [-1.04,0.001,0.61,0.001],[-0.86,0.29,0.64,0.23],[-0.58,0.48,0.64,0.34],
    [-0.20,0.54,0.66,0.39],[0.20,0.53,0.71,0.39],[0.48,0.55,0.74,0.35],
    [0.72,0.59,0.75,0.315],[0.95,0.52,0.72,0.26],[1.13,0.33,0.69,0.17],
    [1.22,0.001,0.685,0.001],
  ];
  const curve=new T.CatmullRomCurve3(stations.map(([z,w,y])=>new T.Vector3(z,w,y)),false,'centripetal');
  const heights=new T.CatmullRomCurve3(stations.map(([z,,,h])=>new T.Vector3(z,h,0)),false,'centripetal');
  const vertices=[], colors=[], indices=[];
  const radial=72, along=84, width=radial+1;
  const shade=new T.Color(),point=new T.Vector3();
  for(let j=0;j<=along;j++) {
    const t=j/along;
    const ring=curve.getPoint(t), height=Math.max(0.001,heights.getPoint(t).y);
    for(let i=0;i<=radial;i++) {
      const a=i/radial*Math.PI*2;
      const n=Math.sin(a);
      let x=Math.cos(a)*Math.max(0.001,ring.y);
      let y=ring.z+n*height;
      const furrow=0.005*(noise(x*42,y*43,ring.x*42)-0.5);
      x+=Math.cos(a)*furrow;y+=n*furrow;
      point.set(x,y,ring.x);
      vertices.push(x,y,ring.x);
      surfaceColor(point,n,shade,true);
      colors.push(shade.r,shade.g,shade.b);
      if(j<along&&i<radial){
        const p=j*width+i, q=p+width;
        indices.push(p,p+1,q,p+1,q+1,q);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  for(let j=0;j<=along;j++){
    const normal=geo.attributes.normal;
    const first=j*width,last=first+radial;
    const n=new T.Vector3().fromBufferAttribute(normal,first)
      .add(new T.Vector3().fromBufferAttribute(normal,last)).normalize();
    normal.setXYZ(first,n.x,n.y,n.z);normal.setXYZ(last,n.x,n.y,n.z);
  }
  return geo;
}

function limbPath(points,radii,radial=18,along=30) {
  const curve=new T.CatmullRomCurve3(points.map(vector));
  const frames=curve.computeFrenetFrames(along,false);
  const vertices=[],indices=[];
  for(let j=0;j<=along;j++){
    const t=j/along,center=curve.getPointAt(t);
    const value=t*(radii.length-1),index=Math.min(radii.length-2,Math.floor(value));
    const radius=mix(radii[index],radii[index+1],value-index);
    for(let i=0;i<=radial;i++){
      const a=i/radial*Math.PI*2;
      const point=center.clone().addScaledVector(frames.normals[j],radius*Math.cos(a))
        .addScaledVector(frames.binormals[j],radius*Math.sin(a));
      vertices.push(point.x,point.y,point.z);
      if(j<along&&i<radial){
        const p=j*(radial+1)+i,q=p+radial+1;
        indices.push(p,p+1,q,p+1,q+1,q);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  return paintGeometry(geometry,point=>clamp((point.y-0.24)*5,-0.75,0.8));
}

function irisGeometry() {
  const vertices=[], colors=[], indices=[];
  const sides=96, levels=6;
  const dark=new T.Color('#693621'), copper=new T.Color('#b0642b'), amber=new T.Color('#f3c471');
  const tone=new T.Color();
  for(let ring=0;ring<=levels;ring++){
    const r=Math.max(0.001,ring/levels);
    for(let i=0;i<=sides;i++){
      const angle=(i%sides)/sides*2*Math.PI;
      const x=Math.cos(angle),y=Math.sin(angle);
      vertices.push(x*r,y*r,0.011*(1-r*r));
      const fibers=0.52+0.20*Math.sin(angle*29+Math.sin(angle*11+r*2))+
        0.14*Math.sin(angle*61-r*4)+0.13*noise(x*32,y*32,r*17);
      tone.copy(dark).lerp(copper,clamp(fibers+r*0.2,0,1))
        .lerp(amber,clamp(fibers*0.65+0.14*Math.sin(r*12),0,1));
      if(r>0.87) tone.lerp(dark,(r-0.87)/0.13*0.64);
      colors.push(tone.r,tone.g,tone.b);
      if(ring<levels&&i<sides){
        const p=ring*(sides+1)+i,q=p+sides+1;
        indices.push(p,q,p+1,p+1,q,q+1);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}

export function buildTreeFrog({model}) {
  const group=(name,parent=model)=>{const item=new T.Group();item.name=name;parent.add(item);return item;};
  const frog=group('Boomkikker'), habitat=group('Bosbodem');
  const skin=new T.MeshPhysicalMaterial({
    vertexColors:true,roughness:0.41,clearcoat:0.3,clearcoatRoughness:0.34,
  });
  const greenSkin=new T.MeshPhysicalMaterial({color:0x76952d,roughness:0.4,clearcoat:0.28});
  const pad=new T.MeshStandardMaterial({color:0x788b3f,roughness:0.57});
  const line=new T.MeshStandardMaterial({color:0x382d1a,roughness:0.7});
  const rim=new T.MeshPhysicalMaterial({color:0x291e17,roughness:0.38,clearcoat:0.4});
  const iris=new T.MeshPhysicalMaterial({vertexColors:true,roughness:0.26,clearcoat:0.51});
  const pupil=new T.MeshPhysicalMaterial({color:0x130c10,roughness:0.13,clearcoat:1});
  const dirt=new T.MeshStandardMaterial({vertexColors:true,roughness:0.93});
  const sphere=new T.SphereGeometry(1,28,18);
  const small=new T.SphereGeometry(1,16,10);
  const irisDisc=irisGeometry();
  function mesh(parent,name,geometry,material,position=[0,0,0],scale=[1,1,1]) {
    const m=new T.Mesh(geometry,material);m.name=name;
    m.position.set(...position);m.scale.set(...scale);
    m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
  }
  function lineMesh(parent,name,points,radius) {
    return mesh(parent,name,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(vector)),24,radius,7),line);
  }
  const torso=group('Kop en rug',frog);
  mesh(torso,'Organisch gevormde huid',frogBody(),skin);
  lineMesh(torso,'Mondlijn',[[-0.555,0.676,0.77],[-0.405,0.619,1.04],[-0.21,0.604,1.143],
    [0,0.606,1.179],[0.21,0.604,1.143],[0.405,0.619,1.04],[0.555,0.676,0.77]],0.012);
  for(const s of [-1,1]){
    const eye=group(s<0?'Oog links':'Oog rechts',frog);
    eye.position.set(s*0.43,0.97,0.71);
    eye.rotation.y=s*0.86;
    const dome=paintGeometry(sphere.clone().scale(0.238,0.218,0.203).translate(s*0.025,0,0),
      point=>clamp(point.y*4,-0.8,0.8));
    mesh(eye,'Oogwelving',dome,skin);
    mesh(eye,'Donkere oogrand',sphere,rim,[0,0.025,0.127],[0.168,0.163,0.061]);
    mesh(eye,'Koperkleurige iris',irisDisc,iris,[0,0.027,0.200],[0.141,0.136,1]);
    mesh(eye,'Horizontale pupil',small,pupil,[0,0.029,0.216],[0.116,0.042,0.015]);
    mesh(torso,'Neusopening',small,line,[s*0.18,0.796,1.137],[0.025,0.012,0.012]);

    const hind=group(s<0?'Achterpoot links':'Achterpoot rechts',frog);
    const front=group(s<0?'Voorpoot links':'Voorpoot rechts',frog);
    const mirrored=points=>points.map(([x,y,z])=>[x*s,y,z]);
    mesh(hind,'Gevouwen dij',limbPath(mirrored([[0.29,0.56,-0.61],[0.53,0.52,-0.64],
      [0.69,0.42,-0.32],[0.72,0.35,-0.14]]),[0.19,0.29,0.255,0.13]),skin);
    mesh(hind,'Teruggevouwen onderbeen',limbPath(mirrored([[0.71,0.33,-0.13],[0.77,0.23,-0.38],
      [0.75,0.14,-0.57],[0.82,0.12,-0.61]]),[0.125,0.112,0.085,0.061]),skin);
    const knee=new T.SphereGeometry(1,12,8).scale(0.135,0.133,0.13).translate(s*0.715,0.348,-0.146);
    mesh(hind,'Afgeronde knie',paintGeometry(knee,point=>clamp((point.y-0.24)*5,-0.75,0.8)),skin);
    mesh(front,'Onderarm',limbPath(mirrored([[0.46,0.56,0.57],[0.6,0.43,0.51],
      [0.59,0.27,0.67],[0.50,0.125,0.84]]),[0.125,0.112,0.087,0.066]),skin);

    function digits(parent,origin,count,spread,length) {
      const fingers=[],tips=[];
      for(let i=0;i<count;i++){
        const angle=(i-(count-1)/2)*spread;
        const span=length*(1-Math.abs(i-(count-1)/2)*0.10);
        const [x,y,z]=origin;
        const dx=Math.sin(angle)*span, dz=Math.cos(angle)*span;
        const tip=[s*(x+dx),y-0.026,z+dz];
        const geometry=limbPath([[s*x,y,z],[s*(x+dx*0.52),y-0.018,z+dz*0.48],tip],
          [0.035,0.028,0.022],10,10);
        fingers.push(geometry);
        tips.push(small.clone().scale(0.047,0.022,0.05).translate(...tip));
      }
      mesh(parent,'Gespreide tenen',mergeGeometries(fingers),skin);
      mesh(parent,'Hechtkussentjes',mergeGeometries(tips),pad);
      for(const geometry of [...fingers,...tips])geometry.dispose();
    }
    digits(front,[0.50,0.126,0.83],4,0.36,0.28);
    digits(hind,[0.82,0.119,-0.57],5,0.33,0.30);
  }

  const rock=new T.IcosahedronGeometry(1,10);
  const rockPoints=rock.attributes.position, rockColors=[];
  for(let i=0;i<rockPoints.count;i++){
    const x=rockPoints.getX(i),y=rockPoints.getY(i),z=rockPoints.getZ(i);
    const texture=noise(x*8,y*8,z*8);
    const field=noise(x*3+1,y*3,z*3);
    const top=clamp(y,0,0.58);
    rockPoints.setXYZ(i,x*(1.55+texture*0.15),-0.14+top*0.40+Math.min(y,0)*0.38+
      (texture-0.5)*0.09+(noise(x*32,y*32,z*32)-0.5)*0.024,z*(1.56+texture*0.11));
    const shade=new T.Color(field>0.38 && y>0.05 ? '#323e20' : '#242b29');
    shade.lerp(new T.Color(field>0.38&&y>0.05?'#76824b':'#716759'),texture*0.63+noise(x*20,y*20,z*20)*0.14);
    rockColors.push(shade.r,shade.g,shade.b);
  }
  rock.setAttribute('color',new T.Float32BufferAttribute(rockColors,3));
  rock.deleteAttribute('normal');
  rock.deleteAttribute('uv');
  const texturedRock=mergeVertices(rock,1e-4);
  texturedRock.computeVertexNormals();
  rock.dispose();
  mesh(habitat,'Bemoste steen',texturedRock,dirt);

  const leafMat=new T.MeshStandardMaterial({color:0x465b34,roughness:0.83,side:T.DoubleSide});
  const leafGeometries=[];
  for(let i=0;i<12;i++){
    const a=hash(i,8,2)*Math.PI*2;
    const x=Math.cos(a)*(1.08+hash(i,3,7)*0.27), z=Math.sin(a)*(1.02+hash(i,9,5)*0.36);
    if(Math.abs(x)<0.51 && z>0.1)continue;
    const shape=new T.Shape();
    shape.moveTo(0,0);
    shape.quadraticCurveTo(-0.19,0.21,0,0.5);
    shape.quadraticCurveTo(0.19,0.21,0,0);
    const leaf=new T.ShapeGeometry(shape,4)
      .scale(0.52+hash(i,1,7)*0.49,0.42+hash(i,3,3)*0.7,1)
      .rotateX(-1.17).rotateY(a).translate(x,0.017,z);
    leafGeometries.push(leaf);
  }
  mesh(habitat,'Bladeren',mergeGeometries(leafGeometries),leafMat);
  leafGeometries.forEach(geo=>geo.dispose());
  return frog;
}
