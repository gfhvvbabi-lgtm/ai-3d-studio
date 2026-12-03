import * as T from 'three';
import { buildValleySky } from './valley-sky.mjs?v=naadloos1';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildTropicalWorld, prepareValleyDetails } from './tropical-world.js?v=9';
import { makeWalkMap } from './valley-walk.mjs';
import { setupRig } from './valley-avatar.mjs';
import { buildVillagers } from './valley-npcs.mjs';
import { setupWork } from './valley-work.mjs?v=vesting1';
import { makeFirstPerson } from './valley-first-person.mjs?v=munten1';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { angleDelta, damp } from './preview/engine/park-motion.mjs';

const params=new URLSearchParams(location.search);
const inFortress=params.get('map')==='2';
const ruinPortal=[58,38];
const $=id=>document.getElementById(id);
const world=$('world'),overlay=$('overlay'),stick=$('stick');
const keys=new Set(), joystick=new T.Vector2(), drag=new T.Vector2();
const movement=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);
let stickPointer=null,viewPointer=null,ready=false,paused=true,began=false;
let yaw=Math.PI,pitch=.38,zoom=4.8,work,firstPerson=false,followPitch=.38;
function resetInput(){
  keys.clear();joystick.set(0,0);stickPointer=viewPointer=null;
  $('thumb').style.transform='';
}
function pause(value){
  if(!ready)return;
  paused=value;resetInput();
  if(value){work?.close();work?.cancel();}
  overlay.hidden=!value;$('touch').hidden=value;
  $('title').textContent=began?'Gepauzeerd':'Verken de vallei';
  $('start').textContent=began?'Verder lopen':'Start';
  $('home').hidden=!began;
  if(!value)began=true;
}
$('start').onclick=()=>pause(false);
$('pause').onclick=()=>pause(!paused);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&began)pause(true)});
window.addEventListener('blur',resetInput);
window.addEventListener('keydown',e=>{
  if(e.code==='Escape'&&!e.repeat){
    if(work?.modal())work.close();
    else pause(!paused);
  }
  if(e.code==='KeyV'&&!e.repeat)$('view-mode').click();
  if(e.code==='KeyE'&&!e.repeat&&!paused){
    if(!$('teleport').hidden && !work?.modal())$('teleport').click();
    else work?.interact();
  }
  if(!paused&&!work?.modal()&&movement.has(e.code)){e.preventDefault();keys.add(e.code)}
});
window.addEventListener('keyup',e=>keys.delete(e.code));
function steer(e){
  const b=stick.getBoundingClientRect(),r=b.width*.32;
  joystick.set((e.clientX-b.x-b.width/2)/r,(e.clientY-b.y-b.height/2)/r).clampLength(0,1);
  $('thumb').style.transform=`translate(${joystick.x*r}px,${joystick.y*r}px)`;
}
stick.addEventListener('pointerdown',e=>{
  if(stickPointer!==null||paused)return;
  stickPointer=e.pointerId;stick.setPointerCapture(e.pointerId);steer(e);
});
stick.addEventListener('pointermove',e=>{if(e.pointerId===stickPointer)steer(e)});
world.addEventListener('pointerdown',e=>{
  if(paused||viewPointer!==null)return;
  viewPointer=e.pointerId;world.setPointerCapture(e.pointerId);drag.set(e.clientX,e.clientY);
});
world.addEventListener('pointermove',e=>{
  if(viewPointer!==e.pointerId)return;
  yaw-=(e.clientX-drag.x)*.006;
  pitch=T.MathUtils.clamp(pitch+(e.clientY-drag.y)*.005,firstPerson?-.92:.13,firstPerson?1.06:1.16);
  drag.set(e.clientX,e.clientY);
});
for(const event of ['pointerup','pointercancel','lostpointercapture']){
  stick.addEventListener(event,e=>{
    if(e.pointerId===stickPointer){stickPointer=null;joystick.set(0,0);$('thumb').style.transform=''}
  });
  world.addEventListener(event,e=>{if(e.pointerId===viewPointer)viewPointer=null});
}
world.addEventListener('wheel',e=>{
  if(paused||firstPerson)return;
  e.preventDefault();zoom=T.MathUtils.clamp(zoom+e.deltaY*.004,2.4,8.5);
},{passive:false});
$('zoom').onclick=()=>{zoom=zoom>5.5?2.8:zoom<4?4.8:7.8};

function labelSign(post,labels) {
  post.getObjectByName('plank').visible=false;
  const panel=document.createElement('canvas');
  panel.width=512;
  panel.height=labels.length===1?138:220;
  const brush=panel.getContext('2d');
  brush.fillStyle='#283e32';
  brush.fillRect(0,0,panel.width,panel.height);
  brush.strokeStyle='#e2bc78';
  brush.lineWidth=7;
  brush.strokeRect(5,5,panel.width-10,panel.height-10);
  brush.font='bold 54px system-ui';
  brush.textAlign='center';
  brush.textBaseline='middle';
  brush.fillStyle='#fff4d9';
  labels.forEach((text,i)=>brush.fillText(text,256,labels.length===1?72:62+i*99,468));
  const map=new T.CanvasTexture(panel);
  map.colorSpace=T.SRGBColorSpace;
  const sign=new T.Sprite(new T.SpriteMaterial({map,toneMapped:false}));
  sign.position.set(0,1.61,0);
  sign.scale.set(1.75,labels.length===1?.47:.75,1);
  post.add(sign);
  return sign;
}

function buildPortal(stage,walk,[x,z]){
  const portal=new T.Group();
  portal.position.set(x,walk.ground(x,z)+.16,z);
  portal.rotation.x=-Math.PI*.5;
  const ring=(radius,tube,color)=>{
    const mesh=new T.Mesh(new T.TorusGeometry(radius,tube,8,48),
      new T.MeshBasicMaterial({color,toneMapped:false}));
    portal.add(mesh);
  };
  ring(1.43,.045,0x71eed8);
  ring(1.03,.026,0xf0a6ff);
  for(let i=0;i<8;i++){
    const angle=i*Math.PI/4;
    const glyph=new T.Mesh(new T.OctahedronGeometry(.15),
      new T.MeshBasicMaterial({color:i%2?0xa9ffe8:0xe893ff,toneMapped:false}));
    glyph.position.set(Math.cos(angle)*1.25,Math.sin(angle)*1.25,.17);
    portal.add(glyph);
  }
  stage.add(portal);
  return portal;
}

async function run(){
  const fortress=inFortress?await import('./fortress-world.js?v=1'):null;
  const [gltf]=await Promise.all([
    new GLTFLoader().loadAsync('./preview/assets/paddenstoelpersonage.glb'),
    fortress?fortress.prepareFortress():prepareValleyDetails(),
  ]);
  const stage=new T.Scene(),mapRoot=new T.Group();
  const sky=buildValleySky(stage);
  stage.add(mapRoot);
  const clip=fortress?null:buildTropicalWorld(mapRoot);
  if(fortress)fortress.buildFortress(mapRoot);
  mapRoot.updateMatrixWorld(true);
  const lanternSockets=[];
  mapRoot.traverse(object=>{
    if(object.userData.lanternSocket)lanternSockets.push(object.getWorldPosition(new T.Vector3()));
  });
  const nearestLamp=new T.PointLight(0xffbe70,8,7.5,2);
  stage.add(nearestLamp);
  let lampTick=0;

  const detailTiles=['HD-gras · gazons en oevers','HD-struiken · dorpshoven en oevers']
    .flatMap(name=>mapRoot.getObjectByName(name)?.children??[]);
  const walk=makeWalkMap(mapRoot);
  const portalSite=fortress?fortress.fortressPortal:ruinPortal;
  const portal=buildPortal(stage,walk,portalSite);
  const teleport=$('teleport');
  teleport.textContent=fortress?'Terug naar de vallei':'Naar kaart 2';
  teleport.onclick=()=>{
    if(teleport.hidden||paused||work.modal())return;
    pause(true);
    location.assign(fortress?'./valley-play.html?arrival=ruine':'./valley-play.html?map=2');
  };
  if(fortress)$('map-title').textContent='Kaart 2 · Ruïnevesting';
  const signs=[];
  mapRoot.traverse(object=>{
    if(object.userData.routeLabels)signs.push(labelSign(object,object.userData.routeLabels));
  });
  const ambient=new T.AnimationMixer(mapRoot);
  if(clip)ambient.clipAction(clip).play();
  const avatar=new T.Group(),body=clone(gltf.scene);
  const pose=setupRig(body);
  const size=new T.Box3().setFromObject(body,true);
  const height=1.28;
  const scale=height/(size.max.y-size.min.y);
  body.scale.setScalar(scale);body.position.y=-size.min.y*scale;
  const restY=body.position.y;
  avatar.add(body);stage.add(avatar);
  const clock=$('day-clock');
  clock.onclick=()=>{if(!ready||paused||work.modal())return;sky.skip();lampTick=0;pitch=firstPerson?-.12:.15;};
  const contact=new T.Mesh(new T.CircleGeometry(.33,24),new T.MeshBasicMaterial({
    color:0x151f19,opacity:.27,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,
  }));
  contact.rotation.x=-Math.PI/2;stage.add(contact);
  const updateVillagers=fortress?null:buildVillagers(stage,gltf.scene,walk,size,contact);
  work=setupWork(stage,walk,avatar,()=>ready&&!paused,fortress?[]:undefined);
  const renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'});
  renderer.toneMapping=T.ACESFilmicToneMapping;
  world.append(renderer.domElement);
  const camera=new T.PerspectiveCamera(54,1,.045,143);
  const viewmodel=makeFirstPerson();
  $('view-mode').onclick=()=>{
    if(!ready||paused||work.modal())return;
    if(!firstPerson)followPitch=pitch;
    firstPerson=!firstPerson;
    pitch=firstPerson?.08:followPitch;
    $('view-mode').textContent=firstPerson?'Derde persoon':'First person';
    $('view-mode').setAttribute('aria-pressed',String(firstPerson));
    $('held-tool').hidden=!firstPerson;
    $('zoom').hidden=firstPerson;
    avatar.visible=contact.visible=!firstPerson;
  };
  let pixelRatio=Math.min(devicePixelRatio,1.12);
  function resize(){
    camera.aspect=world.clientWidth/Math.max(1,world.clientHeight);
    camera.updateProjectionMatrix();renderer.setPixelRatio(pixelRatio);
    renderer.setSize(world.clientWidth,world.clientHeight,false);
  }
  resize();addEventListener('resize',resize);
  let floor,heading=0,phase=0,gait=0;
  let time=0,last=0,frameWindow=0,slowTime=0,distance=zoom;
  const speed=new T.Vector2(),intent=new T.Vector2(),target=new T.Vector3(),eyeRay=new T.Vector3(),subject=new T.Vector3();
  function spawn(){
    const [x,z]=fortress?fortress.fortressArrival:
      params.get('arrival')==='ruine'?[ruinPortal[0],ruinPortal[1]+1.6]:[-2,7];
    floor=walk.ground(x,z);
    avatar.position.set(x,floor,z);
    avatar.rotation.y=heading=fortress?Math.PI:0;yaw=heading+Math.PI;pitch=firstPerson?.08:.38;speed.set(0,0);
    target.copy(avatar.position);target.y+=.88;
  }
  spawn();
  updateVillagers?.(0,0,avatar.position);
  if(fortress)$('home').textContent='Terug naar de zuidpoort';
  $('home').onclick=()=>{spawn();pause(false)};
  $('center').onclick=()=>{yaw=heading+Math.PI;pitch=firstPerson?.08:.38};
  function move(dx,dz){
    const from=avatar.position;
    function step(x,z){
      if(!walk.canWalk(x,z,floor))return false;
      from.x=x;from.z=z;floor=walk.ground(x,z);return true;
    }
    if(!step(from.x+dx,from.z+dz)){
      step(from.x+dx,from.z);
      step(from.x,from.z+dz);
    }
  }
  function frame(now){
    const raw=last?(now-last)*.001:0;last=now;
    const dt=Math.min(.055,raw);
    if(!paused){
      time+=dt;ambient.update(dt);sky.advance(dt);
      frameWindow+=raw;
      if(raw>.034)slowTime+=raw;
      if(frameWindow>3){
        if(slowTime/frameWindow>.60&&pixelRatio>.66){pixelRatio=Math.max(.66,pixelRatio-.15);resize()}
        frameWindow=slowTime=0;
      }
      if(work.modal())resetInput();
      intent.copy(joystick);
      intent.x+=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
      intent.y+=Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'));
      intent.clampLength(0,1);
      const power=intent.length();
      const magnitude=power>.085?3.7*work.speedBonus()*(power-.085)/.915:0;
      if(power>.085){
        const {x,y}=intent;
        intent.set(x*Math.cos(yaw)+y*Math.sin(yaw),-x*Math.sin(yaw)+y*Math.cos(yaw)).normalize();
        const desired=Math.atan2(intent.x,intent.y);
        heading+=angleDelta(heading,desired)*(1-Math.exp(-15*dt));
      }
      speed.x=damp(speed.x,intent.x*magnitude,14,dt);
      speed.y=damp(speed.y,intent.y*magnitude,14,dt);
      const oldX=avatar.position.x,oldZ=avatar.position.z;
      const n=Math.max(1,Math.ceil(speed.length()*dt/.065));
      for(let i=0;i<n;i++)move(speed.x*dt/n,speed.y*dt/n);
      const walked=Math.hypot(avatar.position.x-oldX,avatar.position.z-oldZ);
      const pace=dt?Math.min(1,walked/dt/3.7):0;
      phase+=walked*6.9;
      gait=damp(gait,Math.min(1,pace*2.7),15,dt);
      avatar.position.y=damp(avatar.position.y,floor,22,dt);
      avatar.rotation.y=heading;
      body.position.y=restY+Math.abs(Math.sin(phase))*.033*gait;
      pose(gait,phase,0,0,time,pace);
      updateVillagers?.(dt,time,avatar.position);
      work.update(dt,time);
      const {x,z}=avatar.position;
      teleport.hidden=work.modal()||Math.hypot(x-portalSite[0],z-portalSite[1])>2.65;
      portal.rotation.z=time*.55;
      $('region').textContent=fortress?(Math.hypot(x/40,z/29)<.91?'Binnen de vesting':'Onderweg rond de krater'):x<-27&&z<-8?'Mijnterrassen':((x<-23&&z>13)||(x<-8&&z>32))?'Boerderij':
        x>11&&z>24?'Mangrovemoeras':x>25&&z<-23?'Waterval':x>28?'Visvijver':'Markteiland';
    }
    contact.position.set(avatar.position.x,floor+.012,avatar.position.z);
    subject.copy(avatar.position);
    subject.y+=.87;
    target.lerp(subject,raw?1-Math.exp(-10*dt):1);
    eyeRay.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
    if(firstPerson){
      camera.position.copy(avatar.position);
      camera.position.y+=1.02+Math.sin(phase*2)*.012*gait;
      subject.copy(camera.position).addScaledVector(eyeRay,-1);
      camera.lookAt(subject);
    }else{
      let clear=zoom;
      for(let d=.65;d<zoom;d+=.22){
        const x=target.x+eyeRay.x*d,z=target.z+eyeRay.z*d,y=target.y+eyeRay.y*d;
        if(walk.ground(x,z)>y-.13||walk.blocked(x,z,.11,y-.20,.4)){clear=Math.max(.53,d-.15);break}
      }
      distance=damp(distance,clear,clear<distance?25:7,dt);
      camera.position.copy(target).addScaledVector(eyeRay,distance);camera.lookAt(target);
    }
    sky.render(camera,time);
    const clockText=sky.clock();
    if(clock.textContent!==clockText)clock.textContent=clockText;
    if((lampTick-=dt)<=0){
      lampTick=.22;
      let nearest=null,best=15*15;
      for(const socket of lanternSockets){
        const dist=avatar.position.distanceToSquared(socket);
        if(dist<best){nearest=socket;best=dist;}
      }
      nearestLamp.intensity=nearest?2+sky.night()*22:0;
      if(nearest)nearestLamp.position.copy(nearest);
    }
    for(const sign of signs)sign.visible=sign.parent.position.distanceToSquared(avatar.position)<190;
    for(const tile of detailTiles){
      const dx=tile.position.x+10-avatar.position.x,dz=tile.position.z+10-avatar.position.z;
      tile.visible=dx*dx+dz*dz<44*44;
    }
    renderer.render(stage,camera);
    if(firstPerson)viewmodel.render(renderer,camera.aspect,work.equipped(),gait,phase,work.actionPose(),work.heldShield());
  }
  renderer.domElement.addEventListener('webglcontextlost',event=>{
    event.preventDefault();renderer.setAnimationLoop(null);
    pause(true);$('title').textContent='3D-weergave onderbroken';
    $('help').textContent='Herstart de vallei om verder te gaan.';
    $('start').textContent='Herstart';$('start').onclick=()=>location.reload();
  });
  $('region').textContent=fortress?'Zuidelijke toegangsweg':'Markteiland';
  $('help').textContent=fortress?'Volg de zuidelijke toegangsweg naar de vesting. Met de teleport keer je terug naar de mangroveruïne.':matchMedia('(pointer:coarse)').matches
    ? 'Loop met de joystick. Volg de ruitjes bij het plein om hout en steen te verzamelen.'
    : 'Loop met WASD of de joystick. Gebruik E of de actieknop bij een ruitje.';
  $('start').hidden=false;ready=true;pause(true);
  renderer.setAnimationLoop(frame);
}
run().catch(error=>{
  console.error(error);
  $('title').textContent='De vallei kon niet worden geopend';
  $('help').textContent=error.message;
  $('start').textContent='Opnieuw proberen';$('start').hidden=false;$('start').onclick=()=>location.reload();
});
