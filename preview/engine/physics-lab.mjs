import * as T from 'three';

const stepTime = 1 / 60;
let loading;

export function loadRapier() {
  const source = globalThis.location?.origin
    ? 'https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@0.21.0/dist/rapier.mjs'
    : '@dimforge/rapier3d-compat';
  loading ??= import(source).then(async module => {
    const rapier = module.default;
    await rapier.init();
    return rapier;
  }).catch(error => { loading = undefined; throw error; });
  return loading;
}

export function buildPhysicsLab({model, say, refresh, load=loadRapier}) {
  const get = id=>document.getElementById('physics-'+id);
  const links=[];
  const materials={
    floor:new T.MeshStandardMaterial({color:0x26374d,roughness:0.72}),
    crate:new T.MeshStandardMaterial({color:0xd98b42,roughness:0.64}),
    orb:new T.MeshStandardMaterial({color:0x5bc6ef,metalness:0.4,roughness:0.25}),
    ramp:new T.MeshStandardMaterial({color:0x647894,metalness:0.24,roughness:0.42}),
  };
  const cube=new T.BoxGeometry();
  const sphere=new T.SphereGeometry(1,20,14);
  let rapier,world,paused=false,disposed=false,elapsed=0,steps=0,spawned=0;

  function object(name,material,position,dimensions,ball=false,rotation=0) {
    const mesh=new T.Mesh(ball?sphere:cube,material);
    mesh.name=name;
    mesh.position.set(...position);
    mesh.scale.set(...dimensions);
    mesh.rotation.z=rotation;
    mesh.castShadow=mesh.receiveShadow=true;
    model.add(mesh);
    return mesh;
  }
  const floor=object('Vloer',materials.floor,[0,-0.16,0],[12,0.3,9]);
  const ramp=object('Helling',materials.ramp,[-3,0.45,0],[3.1,0.2,2.1],false,-0.26);
  const walls=[
    object('Rand links',materials.ramp,[-5.9,0.2,0],[0.2,0.5,9]),
    object('Rand rechts',materials.ramp,[5.9,0.2,0],[0.2,0.5,9]),
    object('Rand voor',materials.ramp,[0,0.2,4.4],[12,0.5,0.2]),
    object('Rand achter',materials.ramp,[0,0.2,-4.4],[12,0.5,0.2]),
  ];

  function collider(mesh, dynamic, restitution, ball=false) {
    const descriptor=dynamic ? rapier.RigidBodyDesc.dynamic().setCcdEnabled(ball) : rapier.RigidBodyDesc.fixed();
    descriptor.setTranslation(mesh.position.x,mesh.position.y,mesh.position.z).setRotation(mesh.quaternion);
    const body=world.createRigidBody(descriptor);
    const shape=ball ? rapier.ColliderDesc.ball(mesh.scale.x) :
      rapier.ColliderDesc.cuboid(mesh.scale.x/2,mesh.scale.y/2,mesh.scale.z/2);
    world.createCollider(shape.setRestitution(restitution).setFriction(0.65),body);
    if(dynamic)links.push({mesh,body});
    return body;
  }
  function status() {
    get('stats').textContent=links.length+' bewegende objecten · '+steps+' simulatiestappen';
  }
  function reset() {
    if(!rapier || disposed)return;
    for(const {mesh} of links) model.remove(mesh);
    links.length=0;
    world?.free();
    world=new rapier.World({x:0,y:-Number(get('gravity').value),z:0});
    world.timestep=stepTime;
    elapsed=steps=spawned=0;
    collider(floor,false,0.25);
    collider(ramp,false,0.22);
    for(const wall of walls) collider(wall,false,0.22);
    for(let row=0;row<3;row++){
      for(let col=0;col<3-row;col++){
        const crate=object('Krat '+(links.length+1),materials.crate,
          [1.35+(col-(2-row)/2)*0.82,0.415+row*0.82,0],[0.8,0.8,0.8]);
        collider(crate,true,0.12);
      }
    }
    status();
    refresh();
  }
  function spawn(ball,launch) {
    if(!world || disposed)return;
    if(links.length>=40)return say('Maximaal 40 bewegende objecten. Zet de speelplaats terug om verder te testen.');
    const mesh=object((ball?'Bal ':'Krat ')+(++spawned+6),ball?materials.orb:materials.crate,
      launch ? [-4.6,1.1,0] : [-3.6,3,0],ball?[0.33,0.33,0.33]:[0.72,0.72,0.72],ball);
    const body=collider(mesh,true,ball?0.79:0.14,ball);
    if(launch)body.setLinvel({x:12,y:0.5,z:0},true);
    status();
    refresh();
  }
  const ids=['drop','launch','crate','pause','reset'];
  for(const id of ids)get(id).disabled=true;
  get('drop').onclick=()=>spawn(true,false);
  get('launch').onclick=()=>spawn(true,true);
  get('crate').onclick=()=>spawn(false,false);
  get('reset').onclick=reset;
  get('pause').onclick=()=>{
    paused=!paused;
    get('pause').textContent=paused?'Hervat':'Pauze';
  };
  get('pause').textContent='Pauze';
  get('gravity').onchange=()=>{
    if(world)world.gravity={x:0,y:-Number(get('gravity').value),z:0};
  };
  get('stats').textContent='Rapier wordt geladen…';
  const ready=load().then(module=>{
    if(disposed)return;
    rapier=module;
    reset();
    for(const id of ids)get(id).disabled=false;
    say('Physics-speelplaats klaar');
  }).catch(error=>{
    if(!disposed){
      get('stats').textContent='Physics laden mislukt.';
      say('Rapier kon niet laden: '+error.message);
    }
  });

  return {
    ready,
    tick(dt) {
      if(!world || paused)return;
      elapsed+=Math.min(dt,0.1);
      const old=steps;
      while(elapsed>=stepTime){
        world.step();
        elapsed-=stepTime;
        steps++;
      }
      if(steps===old)return;
      for(const {mesh,body} of links){
        const position=body.translation(),rotation=body.rotation();
        mesh.position.set(position.x,position.y,position.z);
        mesh.quaternion.set(rotation.x,rotation.y,rotation.z,rotation.w);
      }
      if(Math.floor(old/30)!==Math.floor(steps/30))status();
    },
    cleanup() {
      disposed=true;
      world?.free();
      world=null;
      // The scene cleanup owns these shared render resources while attached.
      if (!links.some(({mesh})=>mesh.geometry===sphere)) sphere.dispose();
      if (!links.some(({mesh})=>mesh.material===materials.orb)) materials.orb.dispose();
      if (!links.some(({mesh})=>mesh.material===materials.crate)) materials.crate.dispose();
    },
  };
}
