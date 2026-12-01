import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const v=p=>new T.Vector3(...p);
const lerp=T.MathUtils.lerp;
const smooth=T.MathUtils.smoothstep;

function curvedVolume(points,radii,{radial=18,steps=34,flatten=1,grooves=0}={}) {
  const curve=new T.CatmullRomCurve3(points.map(v),false,'centripetal');
  const frames=curve.computeFrenetFrames(steps,false);
  const position=[],color=[],index=[];
  for(let i=0;i<=steps;i++){
    const t=i/steps,k=t*(radii.length-1),segment=Math.min(radii.length-2,Math.floor(k));
    const radius=lerp(radii[segment],radii[segment+1],k-segment);
    const center=curve.getPointAt(t);
    for(let j=0;j<=radial;j++){
      const theta=j/radial*2*Math.PI;
      const ridge=1+grooves*Math.sin(theta*7+Math.sin(t*5));
      const p=center.clone().addScaledVector(frames.normals[i],Math.cos(theta)*radius*ridge)
        .addScaledVector(frames.binormals[i],Math.sin(theta)*radius*flatten*ridge);
      position.push(...p.toArray());
      const tint=grooves?0.76+0.19*(Math.sin(theta*7+t*2)*0.5+0.5)+0.05*Math.cos(theta*3):1;
      color.push(tint,tint,tint);
      if(i<steps&&j<radial){
        const a=i*(radial+1)+j,b=a+radial+1;
        index.push(a,a+1,b,a+1,b+1,b);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(position,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(color,3));
  geo.setIndex(index);geo.computeVertexNormals();
  return geo;
}

// Hair locks follow an explicit face-facing ribbon so they lie flat across the forehead.
function hairRibbon(points,widths) {
  const path=new T.CatmullRomCurve3(points.map(v),false,'centripetal');
  const position=[],color=[],index=[];
  const sides=24, steps=36;
  for(let i=0;i<=steps;i++){
    const t=i/steps,p=path.getPointAt(t),d=path.getTangentAt(t);
    const across=new T.Vector3(-d.y,d.x,0).normalize();
    const s=t*(widths.length-1),k=Math.min(widths.length-2,Math.floor(s));
    const width=lerp(widths[k],widths[k+1],s-k);
    for(let j=0;j<=sides;j++){
      const a=j/sides*Math.PI*2;
      const grain=Math.sin(Math.cos(a)*35+t*3.1)*0.46+Math.sin(Math.cos(a)*69+t)*0.29;
      const px=p.clone().addScaledVector(across,width*Math.cos(a));
      px.z+=Math.sin(a)*width*(0.29+0.026*grain);
      position.push(...px.toArray());
      const tint=0.64+0.19*(grain+0.75)+0.05*Math.cos(t*9+a*2);
      color.push(tint,tint,tint);
      if(i<steps&&j<sides){
        const q=i*(sides+1)+j,r=q+sides+1;
        index.push(q,q+1,r,q+1,r+1,r);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(position,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(color,3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  // Keep the outside visible as the lock curves through screen space.
  if(geo.attributes.normal.getZ(Math.floor(steps/2)*(sides+1)+sides/4)<0) {
    for(let i=0;i<index.length;i+=3)[index[i+1],index[i+2]]=[index[i+2],index[i+1]];
    geo.setIndex(index);geo.computeVertexNormals();
  }
  return geo;
}

export function buildCrossedArmsCharacter({model}) {
  const group=(name,parent=model)=>{const item=new T.Group();item.name=name;parent.add(item);return item;};
  const character=group('Personage');
  const headPivot=group('Hoofdhouding',character);
  headPivot.position.set(0.06,2.44,0);
  headPivot.rotation.set(-0.035,-0.085,-0.055);
  const upper=group('Hoofd en haar',headPivot);
  upper.position.y=-2.44;
  const stance=group('Lichaamshouding',character);
  stance.rotation.y=0.21;
  const head=group('Gezicht',upper), eyes=group('Ogen en uitdrukking',head);
  const hair=group('Kapsel',upper), pony=group('Hoge paardenstaart',upper);
  pony.position.x=-0.08;
  const clothes=group('Kleding',stance), arms=group('Gekruiste armen',stance), feet=group('Voeten',stance);
  const surface=(color,roughness=0.46,extras={})=>new T.MeshStandardMaterial({color,roughness,...extras});
  const skin=surface(0xf1ad91,0.54);
  const faceSkin=surface(0xffffff,0.56,{vertexColors:true});
  const innerEar=surface(0xdb776a,0.61);
  const crease=surface(0x75463b,0.78);
  const nose=surface(0xd67d70,0.51);
  const eyeWhite=surface(0xf1e6d3,0.27);
  const iris=surface(0x483a31,0.28);
  const pupil=new T.MeshPhysicalMaterial({color:0x101416,roughness:0.16,clearcoat:1});
  const catchlight=new T.MeshBasicMaterial({color:0xf0f6ff});
  const darkHair=new T.MeshPhysicalMaterial({color:0x281b1b,roughness:0.42,clearcoat:0.16,vertexColors:true});
  const warmHair=new T.MeshPhysicalMaterial({color:0x3c2a29,roughness:0.43,clearcoat:0.11,vertexColors:true});
  const eyebrow=surface(0x231718,0.52);
  const shirt=surface(0x252328,0.88);
  const pants=surface(0x1e1d23,0.92);
  const seam=surface(0x353239,0.85);
  const cord=surface(0xa6a39c,0.8);
  const sphere=new T.SphereGeometry(1,32,20);
  const small=new T.SphereGeometry(1,16,10);

  function mesh(parent,name,geometry,material,position=[0,0,0],scale=[1,1,1]) {
    const item=new T.Mesh(geometry,material);
    item.name=name;item.position.set(...position);item.scale.set(...scale);
    item.castShadow=!material.isMeshBasicMaterial;item.receiveShadow=!material.isMeshBasicMaterial;
    parent.add(item);return item;
  }
  function ellipsoid(parent,name,material,position,scale,fine=false){
    return mesh(parent,name,fine?small:sphere,material,position,scale);
  }
  function sweep(parent,name,material,points,radii,options){
    return mesh(parent,name,curvedVolume(points,radii,options),material);
  }
  function line(parent,name,material,points,radius){
    return mesh(parent,name,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v)),16,radius,7),material);
  }

  const face=new T.SphereGeometry(1,64,40);
  const fp=face.attributes.position,colors=[], natural=new T.Color('#efa888'), blush=new T.Color('#d64555');
  const shade=new T.Color();
  for(let i=0;i<fp.count;i++){
    const x=fp.getX(i),y=fp.getY(i),z=fp.getZ(i);
    const jaw=smooth(y,-0.98,-0.37);
    const width=0.675*(0.83+0.17*jaw);
    fp.setXYZ(i,x*width,2.44+y*0.595,z*(z>0?0.528:0.56)+0.025*(1-y*y));
    const cheek=Math.exp(-((Math.abs(x)-0.58)**2*13+(y+0.31)**2*14))*
      smooth(z,0.35,0.94);
    shade.copy(natural).lerp(blush,cheek);
    colors.push(shade.r,shade.g,shade.b);
  }
  face.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  face.computeVertexNormals();
  const normals=face.attributes.normal;
  for(let i=0;i<normals.count;i++){
    if(Math.hypot(normals.getX(i),normals.getY(i),normals.getZ(i))<0.5) normals.setXYZ(i,0,fp.getY(i)>2.44?1:-1,0);
  }
  mesh(head,'Hoofd met wangblos',face,faceSkin);
  ellipsoid(head,'Neus',nose,[0.022,2.205,0.555],[0.074,0.046,0.049]);
  line(head,'Fronsmond',crease,[[-0.061,2.057,0.409],[-0.020,2.079,0.439],[0.023,2.089,0.454],
    [0.063,2.078,0.437],[0.093,2.052,0.412]],0.009);
  for(const s of [-1,1]){
    ellipsoid(head,'Oor',skin,[s*0.625,2.335,-0.019],[0.121,0.174,0.098]);
    ellipsoid(head,'Oorkom',innerEar,[s*0.663,2.337,0.052],[0.071,0.104,0.04],true);
    const white=ellipsoid(eyes,s<0?'Linkeroog':'Rechteroog',eyeWhite,[s*0.275,2.412,0.466],[0.196,0.141,0.077]);
    white.rotation.z=s*0.14;
    ellipsoid(eyes,'Iris',iris,[s*0.24+0.023,2.445,0.537],[0.096,0.1,0.019],true);
    ellipsoid(eyes,'Pupil',pupil,[s*0.238+0.023,2.456,0.551],[0.074,0.079,0.013],true);
    ellipsoid(eyes,'Oogreflectie',catchlight,[s*0.238+0.012,2.486,0.562],[0.016,0.016,0.006],true);
    sweep(eyes,'Schuine wenkbrauw',eyebrow,[[s*0.457,2.539,0.453],[s*0.365,2.536,0.518],
      [s*0.249,2.498,0.551],[s*0.119,2.468,0.552],[s*0.092,2.493,0.541]],
      [0.008,0.025,0.029,0.022,0.004],{steps:25,radial:12,flatten:0.71});
    line(eyes,'Fronslijn',crease,[[s*0.046,2.49,0.532],[s*0.059,2.525,0.529],[s*0.07,2.552,0.525]],0.0045);
  }

  const capPos=[], capColor=[], capIndex=[];
  const sides=64, rings=32;
  for(let row=0;row<=rings;row++){
    const t=row/rings;
    for(let j=0;j<=sides;j++){
      const azimuth=j/sides*Math.PI*2;
      const front=(Math.cos(azimuth)+1)/2;
      const maxTheta=lerp(2.23,1.10,front**1.45);
      const theta=Math.max(0.001,t*maxTheta);
      const wave=1+0.011*Math.sin(azimuth*24+t*2);
      capPos.push(Math.sin(theta)*Math.sin(azimuth)*0.69*wave,2.49+Math.cos(theta)*0.66,
        Math.sin(theta)*Math.cos(azimuth)*0.585*wave-0.045);
      const tint=0.65+0.32*(0.5+0.5*Math.sin(azimuth*22+t*2));
      capColor.push(tint,tint,tint);
      if(row<rings&&j<sides){
        const a=row*(sides+1)+j,b=a+sides+1;
        capIndex.push(a,b,a+1,a+1,b,b+1);
      }
    }
  }
  const cap=new T.BufferGeometry();
  cap.setAttribute('position',new T.Float32BufferAttribute(capPos,3));
  cap.setAttribute('color',new T.Float32BufferAttribute(capColor,3));
  cap.setIndex(capIndex);cap.computeVertexNormals();
  mesh(hair,'Haarkap',cap,darkHair);

  const locks=[];
  function lock(parent,name,points,radii,highlight=false,flatten=0.6){
    const geometry=curvedVolume(points,radii,{steps:32,radial:22,flatten,grooves:0.046});
    locks.push({parent,name,geometry,material:highlight?warmHair:darkHair});
  }
  const fringe=[
    [[0.38,2.946,0.31],[0.19,2.967,0.447],[-0.049,2.873,0.544],[-0.35,2.668,0.558],[-0.53,2.447,0.451],[-0.563,2.203,0.34],[-0.513,1.876,0.319],[-0.59,1.671,0.25]],
    [[0.36,3.047,0.301],[0.126,3.076,0.436],[-0.17,2.954,0.498],[-0.435,2.717,0.472],[-0.63,2.471,0.325],[-0.642,2.195,0.23]],
    [[0.389,2.937,0.30],[0.51,2.877,0.404],[0.624,2.669,0.461],[0.628,2.389,0.427],[0.589,2.07,0.381],[0.618,1.827,0.323],[0.675,1.69,0.261]],
    [[0.476,2.93,0.22],[0.606,2.795,0.29],[0.668,2.548,0.331],[0.661,2.284,0.302],[0.637,1.962,0.244]],
  ];
  fringe.forEach((points,i)=>{
    const widths=i===0?[0.022,0.13,0.155,0.139,0.107,0.052,0.021,0.002]:
      [0.014,0.104,0.098,0.071,0.036,0.002];
    locks.push({parent:hair,geometry:hairRibbon(points,widths),material:i===1?warmHair:darkHair});
  });
  for(let i=0;i<7;i++){
    const d=(i-3)*0.065;
    lock(pony,'Staartlok '+(i+1),[[0.03+d,3.057,-0.42],[-0.22+d,3.37+0.08*Math.cos(i),-0.48],
      [-0.46+d,3.34-0.027*i,-0.65],[-0.70+d,3.10-0.033*i,-0.76],
      [-0.70+d,2.80-0.061*i,-0.81],[-0.82+d,2.53-0.055*i,-0.68-i*0.014],
      [-0.88+d+0.046*Math.sin(i),2.40-0.070*i,-0.60-i*0.03]], [0.018,0.125,0.145,0.124,0.086,0.035,0.0025],i%3===0,0.75);
  }
  for(const s of [-1,1])for(let i=0;i<3;i++){
    const delta=i*0.025;
    lock(hair,'Los haar',[[s*(0.55+delta),2.71,0.35],[s*(0.67+delta),2.39,0.30],
      [s*(0.64+delta),2.02-i*0.073,0.25],[s*(0.66+delta),1.81-i*0.06,0.22]], [0.003,0.012,0.009,0.001],i===0);
  }
  for(const parent of [hair,pony])for(const material of [darkHair,warmHair]){
    const pieces=locks.filter(lock=>lock.parent===parent&&lock.material===material).map(lock=>lock.geometry);
    if(!pieces.length)continue;
    mesh(parent,'Getextureerde haarlokken',mergeGeometries(pieces),material);
    pieces.forEach(geo=>geo.dispose());
  }
  ellipsoid(pony,'Haarband',eyebrow,[0.025,3.036,-0.45],[0.16,0.092,0.14]);

  ellipsoid(clothes,'Hals',skin,[0,1.83,-0.02],[0.154,0.225,0.163]);
  const torsoGeo=new T.LatheGeometry([
    [0.00,0.797],[0.34,0.797],[0.365,0.84],[0.316,1.03],[0.267,1.27],
    [0.285,1.49],[0.31,1.61],[0.277,1.72],[0.157,1.776],[0.00,1.776],
  ].map(p=>new T.Vector2(...p)),40);
  const fabricNormals=torsoGeo.attributes.normal;
  const fabricPositions=torsoGeo.attributes.position;
  for(let i=0;i<fabricNormals.count;i++){
    if(Math.hypot(fabricNormals.getX(i),fabricNormals.getY(i),fabricNormals.getZ(i))<0.5)
      fabricNormals.setXYZ(i,0,fabricPositions.getY(i)>1.3?1:-1,0);
  }
  torsoGeo.normalizeNormals();
  mesh(clothes,'Oversized shirt',torsoGeo,shirt,[0,0,0],[1,1,0.73]);
  const collar=new T.TorusGeometry(0.166,0.018,8,32).rotateX(-Math.PI/2);
  mesh(clothes,'Halsboord',collar,seam,[0,1.748,0.014],[1,1,0.78]);
  for(const s of [-1,1]){
    sweep(clothes,'Wijde mouw',shirt,[[s*0.24,1.62,0],[s*0.325,1.51,0.036],[s*0.37,1.385,0.095]],
      [0.073,0.16,0.145],{flatten:0.89});
    const ox=s*0.16;
    const leg=group(s<0?'Linker broekspijp':'Rechter broekspijp',clothes);
    const shoe=group(s<0?'Linkervoet':'Rechtervoet',feet);
    leg.position.z=s*0.105;
    shoe.position.z=s*0.105;
    sweep(leg,'Broekspijp',pants,[[ox,0.92,-0.02],[ox+s*0.047,0.73,0],
      [ox+s*0.064,0.51,0.042],[ox+s*0.082,0.29,0.044],[ox+s*0.091,0.171,0.05]],
      [0.145,0.176,0.149,0.145,0.114],{flatten:0.92});
    const cuff=new T.TorusGeometry(0.103,0.024,8,28).rotateX(-Math.PI/2);
    mesh(leg,'Broekboord',cuff,seam,[ox+s*0.09,0.17,0.052]);
    ellipsoid(shoe,'Enkel',skin,[ox+s*0.09,0.124,0.064],[0.095,0.125,0.099],true);
    ellipsoid(shoe,'Blote voet',skin,[ox+s*0.1,0.061,0.168],[0.112,0.062,0.18],true);
    for(let i=0;i<4;i++)ellipsoid(shoe,'Teen',skin,[ox+s*(0.027+i*0.042),0.042,0.315-i*0.010],
      [0.026,0.027,0.047-i*0.005],true);
  }
  sweep(arms,'Onderarm links',skin,[[-0.345,1.393,0.085],[-0.365,1.282,0.217],[-0.212,1.309,0.33],
    [0.062,1.441,0.32],[0.198,1.504,0.21]],[0.093,0.106,0.104,0.09,0.068],{flatten:0.86});
  sweep(arms,'Onderarm rechts',skin,[[0.342,1.395,0.10],[0.382,1.289,0.207],[0.229,1.29,0.29],
    [0.028,1.359,0.263],[-0.205,1.445,0.19]],[0.092,0.106,0.103,0.083,0.067],{flatten:0.88});
  ellipsoid(arms,'Hand links',skin,[0.176,1.491,0.228],[0.082,0.077,0.093],true);
  ellipsoid(arms,'Hand rechts',skin,[-0.179,1.425,0.206],[0.078,0.075,0.081],true);
  for(const s of [-1,1]){
    line(clothes,'Koordje',cord,[[s*0.029,0.866,0.241],[s*0.037,0.816,0.257],
      [s*0.022,0.776,0.249]],0.011);
  }
  return character;
}
