import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const v = (x,y,z) => new T.Vector3(x,y,z);

function skin(rows) {
  const positions = rows.flat(2);
  const width = rows[0].length;
  const indices = [];
  for (let i=0; i<rows.length-1; i++) {
    for (let j=0; j<width-1; j++) {
      const a=i*width+j, b=a+width;
      indices.push(a,b,a+1,a+1,b,b+1);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function loft(stations, sample) {
  const knots = stations.map(([z,...dimensions]) => ({z, dimensions}));
  const rows = [];
  for (let segment=0; segment<knots.length-1; segment++) {
    const a=knots[segment], b=knots[segment+1];
    const count=Math.ceil((b.z-a.z)/0.07);
    for (let i=0; i<count; i++) {
      const t=i/count;
      rows.push(sample(T.MathUtils.lerp(a.z,b.z,t),
        ...a.dimensions.map((value,j)=>T.MathUtils.lerp(value,b.dimensions[j],t))));
    }
  }
  const end = knots.at(-1);
  rows.push(sample(end.z,...end.dimensions));
  return skin(rows);
}

export function buildHyperGT({model, showroom = true}) {
  const group = name => { const object=new T.Group();object.name=name;model.add(object);return object; };
  const make = (color, properties={}) => new T.MeshStandardMaterial({color,...properties});
  const red = new T.MeshPhysicalMaterial({
    name:'Hyper GT lak', color:0xb71124, metalness:0.66, roughness:0.24, clearcoat:1, clearcoatRoughness:0.13, side:T.DoubleSide,
  });
  const carbon = make(0x161b23,{metalness:0.32,roughness:0.37});
  const graphite = make(0x252c39,{metalness:0.68,roughness:0.32});
  const black = make(0x080b10,{roughness:0.68});
  const silver = make(0xb9c6d6,{metalness:0.84,roughness:0.28});
  const disc = make(0x7d8593,{metalness:0.78,roughness:0.47});
  const rubber = make(0x151619,{roughness:0.94});
  const leather = make(0x38313a,{roughness:0.77});
  const stitch = make(0xc36853,{roughness:0.7});
  const glass = new T.MeshPhysicalMaterial({
    color:0x7294b1, metalness:0.16, roughness:0.14, clearcoat:0.9,
    transparent:true, opacity:0.34, depthWrite:false, side:T.DoubleSide,
  });
  const headlight = make(0xa6eaff,{emissive:0x6fdcff,emissiveIntensity:2});
  const tail = make(0xf53c38,{emissive:0xec301a,emissiveIntensity:2.1});
  const boxGeo = new T.BoxGeometry();
  const mesh = (parent, geometry, material, position=[0,0,0]) => {
    const object = new T.Mesh(geometry,material);
    object.position.set(...position);
    object.castShadow = !material.transparent;
    object.receiveShadow = !material.transparent;
    parent.add(object);
    return object;
  };
  const box = (parent, material, position, dimensions, rotation=0) => {
    const object = mesh(parent,boxGeo,material,position);
    object.scale.set(...dimensions);
    object.rotation.y = rotation;
    return object;
  };
  const tube = (parent, material, points, radius=0.018) =>
    mesh(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(point=>v(...point))),12,radius,6),material);

  const body = group('Body');
  const cabin = group('Cabin');
  const rear = group('Rear wing / diffuser');
  const lights = group('Lights');

  const stations = [
    [-2.28,0.84,0.66],[-2.15,0.99,0.84],[-1.60,1.05,0.96],[-1.08,1.01,0.94],
    [-0.56,0.95,0.83],[0.2,0.96,0.81],[0.82,1.01,0.85],[1.37,1.04,0.91],
    [1.73,1.00,0.83],[2.12,0.92,0.61],[2.30,0.76,0.47],
  ];
  mesh(body,loft(stations,(z,w,h) => {
    const delta=Math.min(Math.abs(z-1.42),Math.abs(z+1.43));
    const arch = delta < 0.435 ? 0.37 + Math.sqrt(0.435**2-delta**2) : 0.26;
    return [[-w*0.94,Math.min(h-0.17,Math.max(0.26,arch)),z],[-w,h-0.15,z],[-w*0.88,h,z],
      [-w*0.47,h-0.035,z],[0,h-0.055,z],[w*0.47,h-0.035,z],[w*0.88,h,z],
      [w,h-0.15,z],[w*0.94,Math.min(h-0.17,Math.max(0.26,arch)),z]];
  }),red);
  box(body,carbon,[0,0.245,0],[1.40,0.15,4.35]);
  box(body,carbon,[0,0.245,2.18],[1.74,0.07,0.43]);
  box(body,black,[0,0.39,2.18],[1.39,0.31,0.20]);
  box(body,red,[0,0.55,2.17],[1.43,0.10,0.20]);
  box(body,graphite,[0,0.278,2.305],[1.39,0.036,0.10]);
  for (const y of [0.34,0.41,0.47]) box(body,graphite,[0,y,2.282],[0.83,0.018,0.055]);
  for (const side of [-1,1]) {
    const x = factor => side*factor;
    box(body,black,[x(0.72),0.38,2.19],[0.32,0.22,0.15],side*-0.23);
    for (const offset of [0,0.075,0.15]) box(body,graphite,[x(0.65+offset),0.39,2.272],[0.012,0.18,0.022]);
    box(body,carbon,[x(0.91),0.265,-0.02],[0.27,0.115,1.88]);
    box(body,red,[x(1.005),0.32,0.02],[0.065,0.035,1.62]);
    box(body,black,[x(0.97),0.52,-0.76],[0.12,0.24,0.48],side*0.16);
    for(const z of [-0.91,-0.81,-0.71]) box(body,graphite,[x(1.025),0.52,z],[0.03,0.19,0.018]);
    tube(body,carbon,[[x(0.92),0.7,0.76],[x(0.937),0.69,0.14],[x(0.93),0.68,-0.40],[x(0.97),0.73,-0.86]],0.009);
    tube(body,carbon,[[x(0.37),0.826,0.91],[x(0.48),0.856,1.35],[x(0.54),0.769,1.7],[x(0.60),0.619,2.03]],0.012);
    const lamp = [[x(0.63),0.60,2.08],[x(0.785),0.68,1.96],[x(0.89),0.77,1.73]];
    tube(lights,black,lamp,0.061);
    tube(lights,headlight,lamp.map(([a,b,c])=>[a,b+0.021,c+0.014]),0.022);
    tube(lights,tail,[[x(0.35),0.711,-2.26],[x(0.65),0.735,-2.24],[x(0.88),0.785,-2.17]],0.027);
    box(cabin,carbon,[x(0.81),1.045,0.65],[0.27,0.055,0.085],-side*0.22);
    box(cabin,red,[x(0.97),1.077,0.63],[0.25,0.10,0.175],-side*0.18);
    box(cabin,silver,[x(0.97),1.077,0.541],[0.17,0.063,0.012],-side*0.18);
  }

  const cabinStations = [[-1.25,0.50,0.91,0.62],[-0.72,0.50,1.26,0.68],[-0.35,0.51,1.43,0.71],
    [0.28,0.51,1.46,0.68],[0.56,0.48,1.33,0.65],[1.04,0.55,0.86,0.63]];
  mesh(cabin,loft(cabinStations,(z,w,h,foot) => [[-foot,0.82,z],[-w,h,z],[w,h,z],[foot,0.82,z]]),glass);
  mesh(cabin,loft(cabinStations.slice(2,5),(z,w,h) =>
    [[-w,h+0.009,z],[0,h+0.075,z],[w,h+0.009,z]]),carbon);
  for(const s of [-1,1]){
    tube(cabin,carbon,cabinStations.map(([z,w,h])=>[s*w,h+0.005,z]),0.024);
    tube(cabin,carbon,[[s*0.65,0.84,0.27],[s*0.52,1.40,0.25]],0.024);
    box(cabin,leather,[s*0.32,0.86,-0.27],[0.35,0.14,0.48]);
    const back=box(cabin,leather,[s*0.32,1.04,-0.52],[0.34,0.43,0.14]);
    back.rotation.x=-0.16;
    box(cabin,stitch,[s*0.32,1.15,-0.462],[0.24,0.025,0.015]);
    box(cabin,leather,[s*0.32,1.27,-0.56],[0.20,0.13,0.12]);
  }
  box(cabin,carbon,[0,0.91,0.71],[1.08,0.15,0.29]);
  box(cabin,graphite,[0,0.85,0.08],[0.17,0.14,0.73]);
  box(cabin,headlight,[0,0.987,0.58],[0.16,0.012,0.063]);
  mesh(cabin,new T.TorusGeometry(0.135,0.022,8,24),black,[-0.32,1.035,0.48]);
  box(cabin,graphite,[-0.32,1.03,0.48],[0.23,0.035,0.035]);

  box(rear,black,[0,0.46,-2.15],[1.73,0.43,0.22]);
  box(rear,carbon,[0,0.29,-2.21],[1.88,0.08,0.39]);
  for(const x of [-0.74,-0.44,-0.15,0.15,0.44,0.74]) {
    const fin=box(rear,graphite,[x,0.25,-2.17],[0.045,0.18,0.45]);
    fin.rotation.x=0.11;
  }
  for(const x of [-0.60,0.60]){
    box(rear,carbon,[x,0.99,-1.9],[0.10,0.35,0.20]);
    box(rear,carbon,[x*1.50,1.2,-1.98],[0.055,0.18,0.48]);
  }
  const wing=box(rear,carbon,[0,1.18,-1.98],[1.85,0.083,0.43]);
  wing.rotation.x=-0.12;
  const exhaustGeo=new T.CylinderGeometry(0.11,0.11,0.23,16).rotateX(Math.PI/2);
  for(const x of [-0.17,0.17]){
    mesh(rear,exhaustGeo,silver,[x,0.53,-2.30]);
    const outlet = new T.CircleGeometry(0.082,16).rotateY(Math.PI);
    mesh(rear,outlet,black,[x,0.53,-2.418]);
  }

  const tire = new T.LatheGeometry([
    [0.29,-0.145],[0.33,-0.145],[0.365,-0.113],[0.373,-0.078],
    [0.373,0.078],[0.365,0.113],[0.33,0.145],[0.29,0.145],
  ].map(([x,y])=>new T.Vector2(x,y)),40).rotateZ(-Math.PI/2);
  const cylinder = (r,length,n=32) => new T.CylinderGeometry(r,r,length,n).rotateZ(-Math.PI/2);
  const rotorGeo=cylinder(0.252,0.035);
  const hubGeo=cylinder(0.107,0.065,20);
  const rimGeo=new T.TorusGeometry(0.296,0.026,8,36).rotateY(Math.PI/2);
  const spokes=[];
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5;
    spokes.push(new T.BoxGeometry(0.044,0.225,0.035)
      .translate(0,0.184,0).rotateX(a));
  }
  const spokeGeo=mergeGeometries(spokes);
  spokes.forEach(geometry=>geometry.dispose());
  const slots=[];
  for(let i=0;i<18;i++){
    slots.push(new T.BoxGeometry(0.004,0.034,0.008)
      .translate(0,0.213,0).rotateX(i*Math.PI/9+0.12));
  }
  const slotGeo=mergeGeometries(slots);
  slots.forEach(geometry=>geometry.dispose());
  const spinning=[];
  const steering=[];
  for(const [code,x,z] of [['FL',-0.94,1.42],['FR',0.94,1.42],['RL',-0.94,-1.43],['RR',0.94,-1.43]]){
    const wheel=group('Wheel '+code);
    wheel.position.set(x,0.375,z);
    if(code.startsWith('F')) steering.push(wheel);
    const side=Math.sign(x);
    const spin=new T.Group();
    spin.name='Wheel rotor '+code;
    wheel.add(spin);
    spinning.push(spin);
    mesh(spin,tire,rubber);
    mesh(spin,rotorGeo,disc,[side*0.081,0,0]);
    mesh(spin,slotGeo,black,[side*0.101,0,0]);
    mesh(spin,rimGeo,silver,[side*0.137,0,0]);
    mesh(spin,spokeGeo,graphite,[side*0.138,0,0]);
    mesh(spin,hubGeo,silver,[side*0.143,0,0]);
    const caliper=box(wheel,red,[side*0.113,0.09,0.191],[0.057,0.146,0.105]);
    caliper.rotation.x=0.32;
  }

  if (showroom) {
    const platform = group('Presentatieplatform');
    const stageGeo=new T.CylinderGeometry(3.13,3.20,0.10,56);
    mesh(platform,stageGeo,make(0x292f3b,{metalness:0.22,roughness:0.63}),[0,-0.052,0]);
    const ringGeo=new T.TorusGeometry(2.98,0.013,6,56).rotateX(-Math.PI/2);
    mesh(platform,ringGeo,make(0x596e8c,{metalness:0.62,roughness:0.36}),[0,-0.001,0]);
  }
  // Combine fixed box details by material, preserving the Inspector's logical groups.
  for (const section of [body,cabin,rear]) {
    const materials = new Map();
    for (const child of section.children) {
      if (child.geometry !== boxGeo) continue;
      if (!materials.has(child.material)) materials.set(child.material,[]);
      materials.get(child.material).push(child);
    }
    for (const [material, details] of materials) {
      if (details.length < 2) continue;
      const geometries = details.map(detail => {
        detail.updateMatrix();
        return boxGeo.clone().applyMatrix4(detail.matrix);
      });
      const merged = mergeGeometries(geometries);
      geometries.forEach(geometry=>geometry.dispose());
      section.remove(...details);
      mesh(section,merged,material);
    }
  }

  if (!showroom) return [];

  const track = (target, axis, times, angles) => {
    const rotation=new T.Quaternion();
    return new T.QuaternionKeyframeTrack(target.uuid+'.quaternion',times,
      angles.flatMap(angle=>rotation.setFromAxisAngle(axis,angle).toArray()));
  };
  const wheelSteps=Array.from({length:9},(_,i)=>i);
  return [
    new T.AnimationClip('Wielrotatie',3,spinning.map(wheel=>
      track(wheel,v(1,0,0),wheelSteps.map(i=>i*0.375),wheelSteps.map(i=>-i*Math.PI/2)))),
    new T.AnimationClip('Stuurbeweging',4,steering.map(wheel=>
      track(wheel,v(0,1,0),[0,1,2,3,4],[0,.24,0,-.24,0]))),
  ];
}
