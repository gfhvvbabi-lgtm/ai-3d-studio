import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {buildCityPark} from './engine/city-park.mjs?v=6';
import {angleDelta,canOccupy,damp,groundHeight,slideMove} from './engine/park-motion.mjs';

const $=id=>document.getElementById(id);
const world=$('world'), overlay=$('overlay'), start=$('start'), help=$('help');
const app=new URLSearchParams(location.search).has('apk');
const keys=new Set();
const joy=new T.Vector2(), drag=new T.Vector2();
let stickId=null, viewId=null, cameraMoved=0, jumpQueued=false;
let paused=true, ready=false, began=false;
let yaw=Math.PI, pitch=.37, zoom=4.5;
const lowMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const fallbackKeys='WASD of pijltjes om te lopen · Spatie om te springen';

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
      'Beweeg met links. Sleep rechts om rond te kijken. Duw de joystick verder om te rennen.' : fallbackKeys;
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
  e.preventDefault();zoom=T.MathUtils.clamp(zoom+e.deltaY*.004,2.7,7);
},{passive:false});

function setupRig(scene) {
  scene.updateMatrixWorld(true);
  const bones=new Map();
  scene.traverse(o=>{
    if(!o.isBone)return;
    const inv=o.getWorldQuaternion(new T.Quaternion()).invert();
    bones.set(o.name,{
      bone:o,rest:o.quaternion.clone(),
      axes:[new T.Vector3(1,0,0),new T.Vector3(0,1,0),new T.Vector3(0,0,1)].map(axis=>axis.applyQuaternion(inv)),
    });
  });
  const q=new T.Quaternion();
  function rotate(name,x=0,y=0,z=0){
    const info=bones.get(name);
    if(!info)return;
    info.bone.quaternion.copy(info.rest);
    [x,y,z].forEach((a,i)=>{if(a)info.bone.quaternion.multiply(q.setFromAxisAngle(info.axes[i],a))});
  }
  return (gait,phase,air,landing,time,pace)=>{
    const step=Math.sin(phase), weight=gait*(1-air);
    const stride=.55+.35*pace;
    for(const [suffix,sign] of [['.L',1],['.R',-1]]){
      const swing=step*sign;
      rotate('Thigh'+suffix,swing*stride*weight+(sign===1?-.53:.27)*air-.19*landing);
      rotate('Shin'+suffix,Math.max(0,-swing)*(.5+.45*pace)*weight+.44*air+.35*landing);
      rotate('Foot'+suffix,-swing*.17*weight-.21*air-.13*landing);
      rotate('Upper_arm'+suffix,-swing*.63*weight-.65*air,sign*.08*air,sign*.14*air);
      rotate('Forearm'+suffix,-Math.max(0,swing)*.44*weight-.33*air);
      rotate('Hand'+suffix,0,0,sign*.08*swing*weight);
    }
    rotate('Torso',pace*.17*weight+landing*.16-air*.12,step*.085*weight,step*.045*weight);
    rotate('Head',-.05*pace*weight,(gait>.1?step*.03:Math.sin(time*1.1)*.025),-step*.055*weight);
  };
}

function shadowStamp(){
  const size=48,data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const r=Math.hypot(x-(size-1)/2,y-(size-1)/2)/(size/2);
    data[(y*size+x)*4+3]=Math.round(100*Math.max(0,1-r)**1.6);
  }
  const texture=new T.DataTexture(data,size,size);texture.needsUpdate=true;texture.magFilter=T.LinearFilter;
  const mesh=new T.Mesh(new T.PlaneGeometry(1.7,1.35),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
  mesh.rotation.x=-Math.PI/2;mesh.renderOrder=1;return mesh;
}

async function game(){
  const scene=new T.Scene();
  scene.background=new T.Color(0xa6cbd0);
  scene.fog=new T.Fog(0xa6cbd0,25,79);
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
  const camera=new T.PerspectiveCamera(54,1,.05,95);
  let pixelRatio=Math.min(devicePixelRatio,1.38);
  function resize(){
    camera.aspect=world.clientWidth/Math.max(1,world.clientHeight);
    camera.updateProjectionMatrix();renderer.setPixelRatio(pixelRatio);
    renderer.setSize(world.clientWidth,world.clientHeight,false);
  }
  resize();addEventListener('resize',resize);
  const sun=new T.DirectionalLight(0xffedc9,2.85);
  sun.position.set(-38,53,27);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-48,right:48,top:48,bottom:-48,far:130});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.029;
  scene.add(sun,new T.HemisphereLight(0xe4f1ff,0x899579,1.47));
  const mapRoot=new T.Group();
  scene.add(mapRoot);buildCityPark({model:mapRoot});
  const map=mapRoot.userData.referenceMap;
  const gltf=await new GLTFLoader().loadAsync(new URL('./assets/paddenstoelpersonage.glb',import.meta.url).href);
  const actor=new T.Group(), body=gltf.scene;
  const pose=setupRig(body);
  const bounds=new T.Box3().setFromObject(body), scale=.67;
  body.scale.setScalar(scale);body.position.y=-bounds.min.y*scale;
  actor.add(body);scene.add(actor);
  body.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=true}});
  const spawn=map.entrances.north;
  actor.position.set(spawn[0],.17,spawn[2]+.82);
  const shadow=shadowStamp();scene.add(shadow);
  const velocity=new T.Vector2(),desired=new T.Vector2(),target=actor.position.clone().add(new T.Vector3(0,.82,0));
  const cameraVector=new T.Vector3(), subject=new T.Vector3(), cameraPosition=new T.Vector3(), ahead=new T.Vector3();
  let floor=groundHeight(map,spawn[0],spawn[2]+.82);
  let heading=0,phase=0,gait=0,vertical=0,elevation=0,landing=0,air=0,time=0;
  let last=0, slow=0,windowTime=0,distance=zoom;
  $('center').onclick=()=>{yaw+=angleDelta(yaw,heading+Math.PI);pitch=.37;cameraMoved=0};
  ready=true;setPaused(true);
  function render(now){
    requestAnimationFrame(render);
    if(!ready)return;
    const raw=last?(now-last)*.001:0;
    const dt=Math.min(.05,raw);last=now;
    if(!paused){
      time+=dt;cameraMoved=Math.max(0,cameraMoved-dt);
      windowTime+=raw;if(raw>.031)slow+=raw;
      if(windowTime>3){
        if(slow/windowTime>.57&&pixelRatio>.80){pixelRatio=Math.max(.8,pixelRatio-.20);resize()}
        windowTime=slow=0;
      }
      const horizontal=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
      const forward=Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'));
      desired.set(joy.x+horizontal,joy.y+forward).clampLength(0,1);
      const power=desired.length(), sprint=keys.has('ShiftLeft')||keys.has('ShiftRight');
      const speed=(horizontal||forward)?(sprint?4.6:2.65):power<.63?power*3.6:2.27+(power-.63)*5.8;
      if(power>.01){
        desired.multiplyScalar(speed/power);
        const rx=Math.cos(yaw),rz=-Math.sin(yaw);
        desired.set(desired.x*rx+desired.y*Math.sin(yaw),desired.x*rz+desired.y*Math.cos(yaw));
      }
      const ease=power>.01?12:19;
      velocity.x=damp(velocity.x,desired.x,ease,dt);
      velocity.y=damp(velocity.y,desired.y,ease,dt);
      const beforeX=actor.position.x,beforeZ=actor.position.z;
      const steps=Math.max(1,Math.ceil(dt/.012));
      for(let i=0;i<steps;i++)slideMove(map,actor.position,velocity.x*dt/steps,velocity.y*dt/steps,.25);
      const actual=dt>0?Math.hypot(actor.position.x-beforeX,actor.position.z-beforeZ)/dt:0;
      if(power>.06) heading+=angleDelta(heading,Math.atan2(desired.x,desired.y))*(1-Math.exp(-15*dt));
      actor.rotation.y=heading;
      if(jumpQueued && elevation<.001) vertical=4.30;
      jumpQueued=false;
      if(vertical||elevation){
        vertical-=13.8*dt;
        elevation+=vertical*dt;
        if(elevation<=0){landing=Math.min(.82,-vertical*.17);elevation=vertical=0}
      }
      landing=damp(landing,0,14,dt);
      air=damp(air,elevation>0?1:0,16,dt);
      gait=damp(gait,Math.min(1,actual/1.53),14,dt);
      const pace=T.MathUtils.clamp((actual-2.0)/2.3,0,1);
      phase=(phase+Math.PI*2*actual*dt/(1.1+.63*pace))%(Math.PI*2);
      floor=damp(floor,groundHeight(map,actor.position.x,actor.position.z),18,dt);
      actor.position.y=floor+elevation;
      body.position.y=-bounds.min.y*scale+(lowMotion?0:gait*(1-air)*(1-Math.cos(phase*2))*.028)-landing*.047;
      body.scale.set(scale*(1+landing*.065),scale*(1-landing*.10),scale*(1+landing*.065));
      pose(gait,phase,air,landing,time,pace);
      if(!cameraMoved&&viewId===null&&actual>1.55&&Math.abs(joy.x)<.36&&!horizontal){
        yaw+=angleDelta(yaw,heading+Math.PI)*(1-Math.exp(-.65*dt));
      }
    }
    shadow.position.set(actor.position.x,floor+.041,actor.position.z);
    shadow.material.opacity=1-Math.min(.62,elevation*.52);
    shadow.scale.setScalar(1+elevation*.36);
    subject.copy(actor.position);subject.y=floor+.73+elevation*.34;
    ahead.set(Math.sin(heading),0,Math.cos(heading));
    subject.addScaledVector(ahead,.27);
    target.lerp(subject,last===now&&!raw?1:1-Math.exp(-13*dt));
    cameraVector.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
    let clear=zoom;
    for(let d=.7;d<zoom;d+=.22){
      const x=target.x+cameraVector.x*d,z=target.z+cameraVector.z*d;
      if(!canOccupy(map,x,z,.15,false)){clear=Math.max(.65,d-.23);break}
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
