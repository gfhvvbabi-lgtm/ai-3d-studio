import * as T from 'three';
import {buildFrogPlayer,HopCycle} from './engine/frog-hops.mjs?v=2';
import {buildCityPark} from './engine/city-park.mjs?v=8';
import {angleDelta,canOccupy,damp,groundHeight,slideMove} from './engine/park-motion.mjs?v=3';

const $=id=>document.getElementById(id);
const world=$('world'), overlay=$('overlay'), start=$('start'), help=$('help');
const app=new URLSearchParams(location.search).has('apk');
const keys=new Set();
const joy=new T.Vector2(), drag=new T.Vector2();
let stickId=null, viewId=null, cameraMoved=0, jumpQueued=false;
let paused=true, ready=false, began=false;
let yaw=Math.PI, pitch=.24, zoom=.88;
const lowMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const fallbackKeys='WASD of pijltjes om te bewegen · Spatie om te springen · C om te wisselen';

function resetInput() {
  keys.clear();joy.set(0,0);viewId=stickId=null;jumpQueued=false;
  $('thumb').style.transform='';
}
function setPaused(value) {
  if(!ready)return;
  paused=value;
  resetInput();
  overlay.hidden=!value;
  $('touch').hidden=value;
  $('pause').setAttribute('aria-label',value?'Verder spelen':'Pauzeren');
  $('pause').textContent=value?'▶':'Ⅱ';
  if(value) {
    $('overlay-title').textContent=began?'Gepauzeerd':'Verken het Stadspark';
    help.textContent=matchMedia('(pointer:coarse)').matches || app ?
      'Beweeg met de joystick, tik op Spring en wissel bovenaan van personage. Sleep rechts om rond te kijken.' : fallbackKeys;
    start.textContent=began?'Verder spelen':'Verken het park';
    start.hidden=false;
  } else began=true;
}
start.onclick=()=>setPaused(false);
$('pause').onclick=()=>setPaused(!paused);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&began)setPaused(true)});
window.addEventListener('blur',resetInput);
const keyList=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ShiftLeft','ShiftRight'];
window.addEventListener('keydown',e=>{
  if(e.code==='KeyC'&&!e.repeat) return $('switch').click();
  if(e.code==='Escape'&&!e.repeat) return setPaused(!paused);
  if(!paused&&keyList.includes(e.code)){
    e.preventDefault();keys.add(e.code);
    if(e.code==='Space'&&!e.repeat) jumpQueued=true;
  }
});
window.addEventListener('keyup',e=>keys.delete(e.code));
$('jump').addEventListener('pointerdown',e=>{e.preventDefault();jumpQueued=true});
$('jump').addEventListener('keydown',e=>{if(e.code==='Enter'||e.code==='Space'){e.preventDefault();jumpQueued=true}});
const stick=$('stick');
function steer(e){
  const bounds=stick.getBoundingClientRect(),radius=bounds.width*.34;
  const raw=new T.Vector2((e.clientX-bounds.x-bounds.width/2)/radius,(e.clientY-bounds.y-bounds.height/2)/radius);
  raw.clampLength(0,1);
  $('thumb').style.transform=`translate(${raw.x*radius}px,${raw.y*radius}px)`;
  const magnitude=raw.length();
  joy.copy(raw).multiplyScalar(magnitude>.10?(magnitude-.10)/(.90*magnitude):0);
}
stick.addEventListener('pointerdown',e=>{
  if(stickId!==null)return;
  e.preventDefault();
  stickId=e.pointerId;stick.setPointerCapture(stickId);steer(e);
});
stick.addEventListener('pointermove',e=>{if(e.pointerId===stickId)steer(e)});
for(const type of ['pointerup','pointercancel','lostpointercapture']) stick.addEventListener(type,e=>{
  if(e.pointerId!==stickId)return;
  stickId=null;joy.set(0,0);$('thumb').style.transform='';
});
world.addEventListener('pointerdown',e=>{
  if(paused||viewId!==null)return;
  viewId=e.pointerId;world.setPointerCapture(viewId);drag.set(e.clientX,e.clientY);
});
world.addEventListener('pointermove',e=>{
  if(e.pointerId!==viewId)return;
  yaw-=(e.clientX-drag.x)*.006;
  pitch=T.MathUtils.clamp(pitch+(e.clientY-drag.y)*.005,.13,.94);
  drag.set(e.clientX,e.clientY);
  cameraMoved=2.2;
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])world.addEventListener(type,e=>{if(e.pointerId===viewId)viewId=null});
world.addEventListener('wheel',e=>{
  if(paused)return;
  e.preventDefault();zoom=T.MathUtils.clamp(zoom+e.deltaY*.0018,zoom<1.7?.56:1.75,zoom<1.7?1.65:4.6);
},{passive:false});

function shadowStamp(){
  const size=48,data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const r=Math.hypot(x-(size-1)/2,y-(size-1)/2)/(size/2);
    data[(y*size+x)*4+3]=Math.round(100*Math.max(0,1-r)**1.6);
  }
  const texture=new T.DataTexture(data,size,size);texture.needsUpdate=true;texture.magFilter=T.LinearFilter;
  const mesh=new T.Mesh(new T.PlaneGeometry(.142,.125),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
  mesh.rotation.x=-Math.PI/2;mesh.renderOrder=1;return mesh;
}

async function game(){
  const scene=new T.Scene();
  scene.background=new T.Color(0xb9d7dc);
  scene.fog=new T.FogExp2(0xc9dcd2,.019);
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.09;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  world.append(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost',event=>{
    event.preventDefault();setPaused(true);ready=false;
    overlay.hidden=false;start.hidden=false;start.textContent='Herstart';
    start.onclick=()=>location.reload();
    $('overlay-title').textContent='3D-weergave onderbroken';
    help.textContent='Herstart het park om verder te spelen.';
  });
  const camera=new T.PerspectiveCamera(57,1,.017,87);
  let pixelRatio=Math.min(devicePixelRatio,1.38);
  function resize(){
    camera.aspect=world.clientWidth/Math.max(1,world.clientHeight);
    camera.updateProjectionMatrix();renderer.setPixelRatio(pixelRatio);
    renderer.setSize(world.clientWidth,world.clientHeight,false);
  }
  resize();addEventListener('resize',resize);
  const sun=new T.DirectionalLight(0xffe6be,2.65);
  sun.position.set(-43,44,28);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-48,right:48,top:48,bottom:-48,far:130});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.029;
  scene.add(sun,new T.HemisphereLight(0xdeefff,0x8c826a,1.54));
  const mapRoot=new T.Group();
  scene.add(mapRoot);
  const park=buildCityPark({model:mapRoot});
  const map=mapRoot.userData.referenceMap;
  const frogActor=new T.Group();
  scene.add(frogActor);
  const {frog,pose}=buildFrogPlayer(frogActor);
  let actor=frogActor;
  frog.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=true}});
  const spawn=map.entrances.north;
  const floorAtSpawn=groundHeight(map,spawn[0],spawn[2]+.82);
  actor.position.set(spawn[0],floorAtSpawn,spawn[2]+.82);
  const girl=mapRoot.getObjectByName('Boos meisje');
  const girlOffset=girl.position.y-new T.Box3().setFromObject(girl,true).min.y;
  girl.traverse(o=>{if(o.isMesh)o.castShadow=false});
  const legs=[['Linker broekspijp','Linkervoet',-.16],['Rechter broekspijp','Rechtervoet',.16]].map(([legName,footName,x])=>{
    const leg=girl.getObjectByName(legName),foot=girl.getObjectByName(footName);
    const pivot=new T.Group();
    pivot.position.set(x,.90,leg.position.z);
    const stance=girl.getObjectByName('Lichaamshouding');
    stance.add(pivot);
    pivot.add(leg,foot);
    for(const part of [leg,foot])part.position.sub(pivot.position);
    return pivot;
  });
  const head=girl.getObjectByName('Hoofdhouding'),headTilt=head.rotation.z;
  const speed=new T.Vector2();
  let stride=0,walkerBlend=0,vertical=0,girlHeight=0,impact=0;
  const shadow=shadowStamp();scene.add(shadow);
  const desired=new T.Vector2(),target=actor.position.clone().add(new T.Vector3(0,.096,0));
  const cameraVector=new T.Vector3(), subject=new T.Vector3(), cameraPosition=new T.Vector3(), ahead=new T.Vector3();
  const hop=new HopCycle();
  let floor=floorAtSpawn,heading=0,time=0,jumpBuffer=0;
  let last=0, slow=0,windowTime=0,distance=zoom;
  $('center').onclick=()=>{yaw+=angleDelta(yaw,heading+Math.PI);pitch=actor===frogActor?.24:.34;cameraMoved=0};
  $('switch').hidden=false;
  $('switch').onclick=()=>{
    if(!ready||paused||hop.phase!=='idle'||girlHeight>0)return;
    const toGirl=actor===frogActor;
    actor=toGirl?girl:frogActor;
    heading=actor.rotation.y;
    floor=groundHeight(map,actor.position.x,actor.position.z);
    jumpBuffer=0;speed.set(0,0);resetInput();
    zoom=distance=toGirl?2.85:.88;
    target.copy(actor.position);target.y=floor+(toGirl?1.02:.092);
    $('center').click();
    $('switch').textContent=toGirl?'Kikker':'Meisje';
    $('switch').setAttribute('aria-label',toGirl?'Wissel naar kikker':'Wissel naar meisje');
  };
  ready=true;setPaused(true);
  function render(now){
    requestAnimationFrame(render);
    if(!ready)return;
    const raw=last?(now-last)*.001:0;
    const dt=Math.min(.05,raw);last=now;
    if(!paused){
      time+=dt;
      if(!lowMotion)park.updateAtmosphere(time);
      cameraMoved=Math.max(0,cameraMoved-dt);
      windowTime+=raw;if(raw>.031)slow+=raw;
      if(windowTime>3){
        if(slow/windowTime>.57&&pixelRatio>.80){pixelRatio=Math.max(.8,pixelRatio-.20);resize()}
        windowTime=slow=0;
      }
      const horizontal=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
      const forward=Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'));
      desired.set(joy.x+horizontal,joy.y+forward).clampLength(0,1);
      const power=desired.length();
      const rx=Math.cos(yaw),rz=-Math.sin(yaw);
      desired.set(desired.x*rx+desired.y*Math.sin(yaw),desired.x*rz+desired.y*Math.cos(yaw));
      const aimed=power>.085?Math.atan2(desired.x,desired.y):heading;
      if(actor===frogActor){
        if(jumpQueued)jumpBuffer=.28;
        jumpQueued=false;
        if(hop.phase==='idle'&&(jumpBuffer>0||power>.085)){
          hop.begin(power,aimed,jumpBuffer>0);
          jumpBuffer=0;
        }
        jumpBuffer=Math.max(0,jumpBuffer-dt);
        if(hop.phase==='load'||hop.phase==='air'){
          heading+=angleDelta(heading,hop.heading)*(1-Math.exp(-(hop.phase==='load'?33:19)*dt));
        }else if(power>.085){
          heading+=angleDelta(heading,aimed)*(1-Math.exp(-11*dt));
        }
        hop.update(dt);
        const hops=Math.max(1,Math.ceil(hop.distance/.04));
        for(let i=0;i<hops;i++) slideMove(map,actor.position,Math.sin(hop.heading)*hop.distance/hops,Math.cos(hop.heading)*hop.distance/hops,.034);
        floor=damp(floor,groundHeight(map,actor.position.x,actor.position.z),20,dt);
        actor.position.y=floor+hop.height;
        actor.rotation.y=heading;
        pose(hop,time);
        if(!cameraMoved&&viewId===null&&hop.distance>.005&&Math.abs(joy.x)<.24&&!horizontal){
          yaw+=angleDelta(yaw,heading+Math.PI)*(1-Math.exp(-.60*dt));
        }
      }else{
        const running=keys.has('ShiftLeft')||keys.has('ShiftRight')||power>.76;
        const pace=(running?3.55:1.83)*power;
        speed.x=damp(speed.x,power?desired.x*pace/power:0,13,dt);
        speed.y=damp(speed.y,power?desired.y*pace/power:0,13,dt);
        if(power>.08)heading+=angleDelta(heading,aimed)*(1-Math.exp(-14*dt));
        const oldX=actor.position.x,oldZ=actor.position.z;
        const steps=Math.max(1,Math.ceil(dt/.012));
        for(let i=0;i<steps;i++)slideMove(map,actor.position,speed.x*dt/steps,speed.y*dt/steps,.24);
        const actual=dt?Math.hypot(actor.position.x-oldX,actor.position.z-oldZ)/dt:0;
        if(jumpQueued&&!girlHeight)vertical=3.45;
        jumpQueued=false;
        if(vertical||girlHeight){
          vertical-=12.5*dt;girlHeight+=vertical*dt;
          if(girlHeight<=0){vertical=girlHeight=0;impact=.12}
        }
        floor=damp(floor,groundHeight(map,actor.position.x,actor.position.z),18,dt);
        walkerBlend=damp(walkerBlend,Math.min(1,actual/1.6),13,dt);
        stride+=actual*dt*(running?4.7:6.5);
        impact=damp(impact,0,15,dt);
        actor.position.y=floor+girlOffset+girlHeight+walkerBlend*(1-Math.cos(2*stride))*.024-impact*.16;
        actor.rotation.y=heading;
        legs.forEach((leg,i)=>{
          const swing=Math.sin(stride)*(i===0?1:-1)*walkerBlend*(running?.51:.40);
          leg.rotation.x=girlHeight>0?swing*.21+(i===0?-.41:.24):swing;
        });
        head.rotation.z=headTilt+Math.sin(stride)*walkerBlend*.027;
        if(!cameraMoved&&viewId===null&&actual>1.3&&Math.abs(joy.x)<.24&&!horizontal)
          yaw+=angleDelta(yaw,heading+Math.PI)*(1-Math.exp(-.65*dt));
      }
    }
    const playingGirl=actor===girl;
    $('switch').disabled=hop.phase!=='idle'||girlHeight>0;
    const other=playingGirl?frogActor:girl;
    const obstacle=map.characters[0];
    obstacle[0]=other.position.x;obstacle[1]=other.position.z;obstacle[2]=playingGirl?.034:.23;
    const height=playingGirl?girlHeight:hop.height;
    shadow.position.set(actor.position.x,floor+.022,actor.position.z);
    shadow.material.opacity=1-Math.min(.67,height*1.1);
    shadow.scale.setScalar((playingGirl?4.9:1)*(1+height*.70));
    subject.copy(actor.position);subject.y=floor+(playingGirl?.99:.092)+height*(lowMotion?.22:.47);
    ahead.set(Math.sin(heading),0,Math.cos(heading));
    subject.addScaledVector(ahead,playingGirl?.30:.09);
    target.lerp(subject,raw?1-Math.exp(-12*dt):1);
    cameraVector.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
    let clear=zoom;
    for(let d=.16;d<zoom;d+=.065){
      const x=target.x+cameraVector.x*d,z=target.z+cameraVector.z*d;
      if(!canOccupy(map,x,z,.085,false)){clear=Math.max(.20,d-.075);break}
    }
    distance=damp(distance,clear,clear<distance?20:6,dt);
    cameraPosition.copy(target).addScaledVector(cameraVector,distance);camera.position.copy(cameraPosition);
    camera.lookAt(target);
    const [x,z]=[actor.position.x,actor.position.z];
    const area=z<-12 ? (x<-13?'Paviljoen':'Noordelijke laan') :
      x>4 ? 'Vijverpad' : z>7 ? (x<-8?'Basketbalveld':'Speeltuin') : 'Centraal gazon';
    if($('area').textContent!==area) $('area').textContent=area;
    if(!paused||raw===0||cameraMoved)renderer.render(scene,camera);
  }
  requestAnimationFrame(render);
}
game().catch(error=>{
  console.error(error);$('overlay-title').textContent='Het park kon niet starten';
  help.textContent='De 3D-weergave kon niet worden geladen. Sluit de app en open ze opnieuw.';
});
