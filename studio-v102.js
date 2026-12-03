import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {buildLevel} from './level-v101.js';
import {buildRobot} from './robot.js';
import {buildVilla} from './villa.js';
import {buildGardenGame} from './garden-game.js';
const $=id=>document.getElementById(id),view=$('view'),status=$('status');
try{
const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.1,150);
const overhead=new T.OrthographicCamera(-1,1,1,-1,.1,420);
let activeCamera=camera, renderPass;
let overheadSize=1;
const renderer=new T.WebGLRenderer({antialias:true});renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;renderer.shadowMap.type=T.PCFSoftShadowMap;view.append(renderer.domElement);
const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.maxDistance=80;controls.minDistance=.5;
const hemi=new T.HemisphereLight(0xdcecff,0x535039,.85);scene.add(hemi);
const sun=new T.DirectionalLight(0xffe6c6,2.4);sun.position.set(-9,12,8);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,far:60});sun.shadow.normalBias=.025;scene.add(sun);
const rim=new T.DirectionalLight(0x75baff,2);rim.position.set(5,6,-5);rim.visible=false;scene.add(rim);
const grid=new T.GridHelper(30,30);grid.visible=false;scene.add(grid);
const outline=new T.BoxHelper(new T.Object3D(),0x38bdf8);outline.visible=false;outline.material.depthTest=false;outline.renderOrder=999;scene.add(outline);
let level;
let model,cleanup,project,mixer,clips=[],action,selected,parts=[],composer,bloom,night=false,cinema=false,exporting=false,importing=false;
let last=performance.now(),sample=last,frames=0;
function say(t){status.textContent=t}
function updateLighting(){scene.background=new T.Color(isWorld()&&!night&&!cinema?0x233d35:cinema?0x101827:night||project==='neon'?0x17243d:0x9db8c9);sun.intensity=cinema?3:night?.25:2.4;hemi.intensity=cinema?.65:night?.45:.85;rim.visible=cinema;scene.environmentIntensity=night&&!cinema?.15:project==='robot'?.8:.35;const shadowSize=isWorld()?63:12;
sun.position.set(isWorld()?-47:-9,isWorld()?72:12,isWorld()?37:8);
Object.assign(sun.shadow.camera,{left:-shadowSize,right:shadowSize,top:shadowSize,bottom:-shadowSize,far:isWorld()?210:60});
sun.shadow.camera.updateProjectionMatrix();
renderer.shadowMap.needsUpdate=true;
$('light').setAttribute('aria-pressed',String(night));$('cinema').setAttribute('aria-pressed',String(cinema))}
function resizeOverhead(aspect) {
  const size=overheadSize/Math.min(1,aspect);
  Object.assign(overhead,{left:-size*aspect,right:size*aspect,top:size,bottom:-size});
  overhead.updateProjectionMatrix();
}
function useCamera(next) {
  const previous=activeCamera;
  activeCamera=controls.object=next;
  if(renderPass)renderPass.camera=next;
  if(previous===next)return;
  // OrbitControls clears damping and pan accumulators during its next update.
  const damping=controls.enableDamping;
  controls.enableDamping=false;
  controls.update();
  controls.enableDamping=damping;
}
const isWorld=()=>Boolean(model?.userData.tropicalWorld);
function resize(){const w=Math.max(1,view.clientWidth),h=Math.max(1,view.clientHeight);renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();resizeOverhead(w/h);if(composer){composer.setPixelRatio(Math.min(renderer.getPixelRatio(),1.25));composer.setSize(w,h)}}
function quality(){const [ratio,shadow]=({low:[1,512],medium:[1.25,1024],high:[1.75,2048],ultra:[2,4096]})[$('quality').value];renderer.setPixelRatio(Math.min(devicePixelRatio,isWorld()&&$('quality').value!=='ultra'?1.25:ratio));renderer.shadowMap.enabled=$('quality').value!=='low';sun.shadow.map?.dispose();sun.shadow.map=null;const size=Math.min(shadow,renderer.capabilities.maxTextureSize);sun.shadow.mapSize.set(size,size);renderer.shadowMap.needsUpdate=true;resize()}
function fitWorld(model,top) {
  const bounds=new T.Box3().setFromObject(model);
  const target=bounds.getCenter(new T.Vector3());
  const size=bounds.getSize(new T.Vector3());
  controls.maxDistance=390;
  camera.far=450;
  camera.fov=35;
  camera.updateProjectionMatrix();
  if(top) {
    useCamera(overhead);
    overhead.zoom=1;
    const northUpAspect=camera.aspect;
    overheadSize=Math.max(size.z,size.x/northUpAspect)*Math.min(1,northUpAspect)*.52;
    resizeOverhead(northUpAspect);
    controls.target.copy(target);
    overhead.position.copy(target).add(new T.Vector3(0,240,.00024));
  } else {
    useCamera(camera);
    const direction=new T.Vector3(.012,1,.61).normalize();
    const right=new T.Vector3(0,1,0).cross(direction).normalize();
    const vertical=direction.clone().cross(right);
    const tangent=Math.tan(T.MathUtils.degToRad(camera.fov/2));
    let distance=0;
    for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]) {
      const p=new T.Vector3(x,y,z).sub(target);
      distance=Math.max(distance,p.dot(direction)+1.03*Math.max(
        Math.abs(p.dot(right))/(tangent*camera.aspect),Math.abs(p.dot(vertical))/tangent));
    }
    controls.target.copy(target);
    camera.position.copy(target).addScaledVector(direction,distance);
  }
  controls.update();
}
function fit(obj,top=false){if(!obj)return;if(isWorld()&&obj===model){fitWorld(obj,top);return}
useCamera(camera);
controls.maxDistance=isWorld()?390:80;camera.far=isWorld()?450:150;camera.fov=42;camera.updateProjectionMatrix();obj.updateWorldMatrix(true,true);const b=new T.Box3().setFromObject(obj);if(b.isEmpty())return;const center=b.getCenter(new T.Vector3()),radius=Math.max(.2,b.getBoundingSphere(new T.Sphere()).radius);const v=T.MathUtils.degToRad(camera.fov/2),h=Math.atan(Math.tan(v)*camera.aspect),d=radius/Math.sin(Math.min(v,h))*1.12;controls.target.copy(center);camera.position.copy(center).add(new T.Vector3(top?0:.65,top?1:.4,top?.001:1).normalize().multiplyScalar(d));controls.update()}
let editableMaterials=[];
function syncWorldEdit(obj) {
  $('world-edit').hidden=!isWorld()||!obj;
  editableMaterials=[];
  if($('world-edit').hidden)return;
  for(const axis of ['x','y','z'])$('world-'+axis).value=Number(obj.position[axis].toFixed(3));
  $('world-angle').value=Number(T.MathUtils.radToDeg(obj.rotation.y).toFixed(2));
  $('world-scale').value=Number(obj.scale.x.toFixed(3));
  const sources=new Map();
  obj.traverse(mesh=>{
    if(!mesh.isMesh||!mesh.material?.color)return;
    const mat=mesh.material;
    if(!sources.has(mat))sources.set(mat,[]);
    sources.get(mat).push(mesh);
  });
  editableMaterials=[...sources.values()];
  $('world-material').replaceChildren(...editableMaterials.map(([mesh],i)=>new Option(mesh.material.name||'Materiaal '+(i+1),i)));
  $('world-color').disabled=!editableMaterials.length;
  syncWorldColor();
}
function syncWorldColor() {
  const material=editableMaterials[Number($('world-material').value)]?.[0].material;
  if(material)$('world-color').value='#'+material.color.getHexString();
}
$('world-material').onchange=syncWorldColor;
$('world-color').onchange=()=>{
  const meshes=editableMaterials[Number($('world-material').value)];
  if(!meshes?.length)return;
  const before=meshes[0].material;
  const after=before.clone();
  after.color.set($('world-color').value);
  meshes.forEach(mesh=>{mesh.material=after});
  let shared=false;
  model.traverse(object=>{if(object.material===before)shared=true});
  if(!shared)before.dispose();
};
for(const axis of ['x','y','z','angle','scale'])$('world-'+axis).onchange=()=>{
  const field=$('world-'+axis),value=field.valueAsNumber;
  if(selected&&Number.isFinite(value)&&field.checkValidity()) {
    if(axis==='angle')selected.rotation.y=T.MathUtils.degToRad(value);
    else if(axis==='scale')selected.scale.setScalar(value);
    else selected.position[axis]=value;
  }
  renderer.shadowMap.needsUpdate=true;
  syncWorldEdit(selected);
};
function select(obj){syncWorldEdit(obj);selected=obj;outline.visible=!!obj;if(obj)outline.setFromObject(obj);$('part').value=obj?.uuid||'';$('focus').disabled=!obj;$('selection').textContent=obj?((isWorld()?obj.userData.name:null)||obj.name||obj.type)+' · '+obj.children.length+' subonderdelen':'Geen selectie'}
function listParts(){parts=[];if(isWorld()){model.traverse(o=>{if(o.userData.worldArea||o.userData.worldObject)parts.push(o)})}else if(project==='robot'){model.traverse(o=>{if(o.isGroup&&o.name)parts.push(o)})}else if((project==='level'||project==='neon')){parts=model.getObjectByName('Levelobjecten').children.slice()}else{parts=model.children.filter(o=>o.isGroup||o.isMesh||o.isInstancedMesh)}$('part').replaceChildren(new Option('Geen selectie',''));for(let i=0;i<parts.length;i++){const o=parts[i];let name=(isWorld()?o.userData.name:null)||o.name||o.geometry?.type||o.type;let p=o;while(p&&p!==model){if(/ (1|-1)$/.test(p.name)){if(!/ (1|-1)$/.test(name))name+=' ('+(p.name.endsWith('-1')?'links':'rechts')+')';break}p=p.parent} $('part').add(new Option(isWorld()?(o.userData.worldArea?'':'　↳ ')+name:name+' · '+(i+1),o.uuid))}select(null)}
function dispose(){if(!model)return;select(null);mixer?.stopAllAction();mixer?.uncacheRoot(model);mixer=null;clips=[];action=null;cleanup?.();cleanup=null;level=null;const gs=new Set(),ms=new Set(),ts=new Set();model.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.material)for(const m of [].concat(o.material)){ms.add(m);for(const v of Object.values(m))if(v?.isTexture)ts.add(v)}});gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());ts.forEach(t=>t.dispose());scene.remove(model)}
function syncAnim(){const active=!!action;$('play').disabled=!active;$('seek').disabled=!active;$('speed').disabled=!active;$('play').textContent=active&&action.paused?'Afspelen':'Pauze';const duration=active?action.getClip().duration:0;$('seek').max=duration||1;$('seek').value=active?action.time:0;$('time').textContent=(active?action.time:0).toFixed(2)+' / '+duration.toFixed(2)+' s'}
function setAnim(){mixer?.stopAllAction();action=null;if(mixer&&$('anim').value!=='none'){action=mixer.clipAction(clips[Number($('anim').value)]);action.reset().play();action.setEffectiveTimeScale(Number($('speed').value));mixer.update(0)}syncAnim()}
function activateProject(id, label) {
  grid.visible = id === 'test';
  $('anim').replaceChildren(new Option('Stilstaan', 'none'), ...clips.map(
    (clip, index) => new Option(clip.name || 'Animatie ' + (index + 1), index)
  ));
  $('anim').disabled = !clips.length;
  syncAnim();
  listParts();
  renderer.shadowMap.autoUpdate=!isWorld();
  quality();
  updateLighting();
  fit(model, id === 'neon');
  if (isWorld() && clips.length) {
    $('anim').value='0';
    setAnim();
  }
  say(id === 'garden' ? 'GARDEN QUEST · Start spel om je tuinmissie te beginnen' : id === 'neon' ? 'NEON ESCAPE · druk op Speeltest om te starten' : label);
}

async function load(id) {
  if (exporting || importing) return;
  if (id === 'imported') {
    $('project').value = project;
    return;
  }
  let buildTropicalWorld, buildFortress, blokgloed;
  if (id === 'tropical' || id === 'fortress' || id === 'blokgloed') {
    importing=true;
    $('import').disabled=$('export').disabled=$('project').disabled=true;
    try {
      say($('project').selectedOptions[0].textContent+' laden…');
      if (id === 'blokgloed') {
        ({scene:blokgloed}=await new GLTFLoader().loadAsync('./assets/blokgloed/blokgloed.glb'));
      } else if (id === 'fortress') {
        const fortress=await import('./fortress-world.js?v=1');
        await fortress.prepareFortress();
        ({buildFortress}=fortress);
      } else {
        const tropical=await import('./tropical-world.js?v=9');
        await tropical.prepareValleyDetails();
        ({buildTropicalWorld}=tropical);
      }
    } catch (error) {
      $('project').value=project??'robot';
      say('Het project kon niet worden geladen: '+error.message);
      return;
    } finally {
      importing=false;
      $('import').disabled=$('export').disabled=$('project').disabled=false;
    }
  }
  dispose();
  $('imported-project')?.remove();
  project = id;
  model = new T.Group();
  model.name = id;
  scene.add(model);
  if (id === 'tropical') {
    model.name = 'Magisch-tropische vallei';
    clips = [buildTropicalWorld(model)];
    mixer = new T.AnimationMixer(model);
  } else if (id === 'fortress') {
    model.name='Ruïnevesting';
    buildFortress(model);
  } else if (id === 'blokgloed') {
    model.name = 'Blokgloed · 3D-blokken';
    blokgloed.traverse(object => {
      if (object.isMesh) object.castShadow = object.receiveShadow = true;
    });
    model.add(...blokgloed.children.slice());
  } else if (id === 'villa') {
    cleanup = buildVilla({model, scene, renderer});
  } else if (id === 'garden') {
    const villaCleanup = buildVilla({model, scene, renderer});
    level = buildGardenGame({model,camera,controls,say,fit:()=>fit(model),isBusy:()=>importing||exporting});
    const gardenCleanup=level.cleanup;
    cleanup=()=>{gardenCleanup();villaCleanup()};
  } else if (id === 'level' || id === 'neon') {
    level = buildLevel({
      model, say, refresh: listParts, highlight: select, focusLevel: () => fit(model, true), neon: id === 'neon',
      isBusy: () => importing || exporting,
    });
    cleanup = level.cleanup;
  } else if (id === 'robot') {
    const result = buildRobot({model, scene, renderer});
    cleanup = result.cleanup;
    clips = result.clips;
    mixer = new T.AnimationMixer(model);
  } else {
    const mesh = new T.Mesh(new T.TorusKnotGeometry(1,.3,128,24), new T.MeshStandardMaterial({color:0x168fc1,metalness:.45,roughness:.25}));
    mesh.name = 'Torus';
    mesh.position.y = 1.5;
    mesh.castShadow = true;
    model.add(mesh);
  }
  activateProject(id, $('project').selectedOptions[0].textContent + ' · 3D-project');
}

const fileInput = $('model-file');
$('import').onclick = () => fileInput.click();
fileInput.onchange = async () => {
  const file = fileInput.files[0];
  fileInput.value = '';
  if (!file || importing || exporting) return;
  importing = true;
  $('import').disabled = $('export').disabled = $('project').disabled = true;
  try {
    say('GLB openen…');
    const data = await file.arrayBuffer();
    if (data.byteLength < 12 || new DataView(data).getUint32(0, true) !== 0x46546c67) {
      throw new Error('Kies een geldig .glb-bestand');
    }
    const result = await new GLTFLoader().parseAsync(data, '');
    dispose();
    project = 'imported';
    model = result.scene.children.find(child=>child.userData.tropicalWorld) ?? result.scene;
    if (isWorld()) model.traverse(object=>{
      if(!object.isMesh)return;
      object.castShadow=Boolean(object.userData.worldCastsShadow);
      object.receiveShadow=true;
    });
    model.name = file.name.replace(/\.glb$/i, '');
    clips = result.animations;
    if (clips.length) mixer = new T.AnimationMixer(model);
    scene.add(model);
    $('imported-project')?.remove();
    const option = new Option(model.name, project, false, true);
    option.id = 'imported-project';
    $('project').add(option);
    $('project').value = project;
    activateProject(project, file.name + ' · geopend');
  } catch (error) {
    say('Importfout: ' + error.message);
  } finally {
    importing = false;
    $('import').disabled = $('export').disabled = $('project').disabled = false;
  }
};

$('part').onchange=()=>select(parts.find(o=>o.uuid===$('part').value));$('focus').onclick=()=>fit(selected);$('clear').onclick=()=>select(null);
const ray=new T.Raycaster(),pointer=new T.Vector2(),touches=new Set();let tap=null;
renderer.domElement.addEventListener('pointerdown',e=>{touches.add(e.pointerId);if(touches.size===1)tap={id:e.pointerId,x:e.clientX,y:e.clientY};else tap=null});
renderer.domElement.addEventListener('pointermove',e=>{if(tap&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>9)tap=null});
renderer.domElement.addEventListener('pointercancel',e=>{touches.delete(e.pointerId);tap=null});
renderer.domElement.addEventListener('pointerup',e=>{touches.delete(e.pointerId);if(!tap||tap.id!==e.pointerId)return;tap=null;if(!$('inspect').open||level?.playing)return;const rect=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(pointer,activeCamera);const hit=ray.intersectObject(model,true)[0];let o=hit?.object;while(o&&o!==model&&!parts.includes(o))o=o.parent;select(o&&o!==model?o:null)});
$('anim').onchange=setAnim;$('play').onclick=()=>{if(action){action.paused=!action.paused;syncAnim()}};$('speed').onchange=()=>action?.setEffectiveTimeScale(Number($('speed').value));$('seek').oninput=()=>{if(!action)return;action.paused=true;action.time=Math.min(Number($('seek').value),action.getClip().duration-.0001);mixer.update(0);syncAnim()};
$('quality').onchange=quality;$('project').onchange=()=>load($('project').value);$('reset').onclick=()=>fit(model);$('top').onclick=()=>fit(model,true);$('grid').onclick=()=>grid.visible=!grid.visible;$('light').onclick=()=>{night=!night;updateLighting()};
$('cinema').onclick=()=>{try{if(!composer){composer=new EffectComposer(renderer);renderPass=new RenderPass(scene,activeCamera);composer.addPass(renderPass);bloom=new UnrealBloomPass(new T.Vector2(1,1),.7,.45,.75);composer.addPass(bloom);composer.addPass(new OutputPass());resize()}cinema=!cinema;updateLighting()}catch(e){cinema=false;updateLighting();say('Cinematic niet beschikbaar: '+e.message)}};
$('export').onclick=async()=>{if(exporting||importing)return;if(level?.playing){say('Stop de speeltest voor je exporteert');return;}exporting=true;$('import').disabled=true;$('export').disabled=true;$('project').disabled=true;const wasPaused=action?.paused; if(action)action.paused=true;try{say('GLB exporteren…');const data=await new GLTFExporter().parseAsync(model,{binary:true,animations:clips});const url=URL.createObjectURL(new Blob([data],{type:'model/gltf-binary'}));const a=document.createElement('a');a.href=url;a.download=(isWorld()||project==='imported'?model.name:project)+'.glb';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);say('GLB aangemaakt')}catch(e){say('Exportfout: '+e.message)}finally{if(action)action.paused=wasPaused;exporting=false;$('import').disabled=false;$('export').disabled=false;$('project').disabled=false}};
new ResizeObserver(resize).observe(view);quality();
const requested = new URLSearchParams(location.search).get('project');
const initialProject = ['level','neon','robot','villa','test','garden','tropical','fortress','blokgloed'].includes(requested) ? requested : 'robot';
$('project').value = initialProject;
load(initialProject);
renderer.info.autoReset=false;
renderer.setAnimationLoop(()=>{const now=performance.now(),dt=Math.min((now-last)/1000,.05);last=now;mixer?.update(dt);level?.tick(dt);controls.update();if(selected)outline.update();renderer.info.reset();if(cinema&&composer){try{composer.render()}catch(e){cinema=false;updateLighting();say('Bloom uitgeschakeld: '+e.message);renderer.render(scene,activeCamera)}}else renderer.render(scene,activeCamera);frames++;if(now-sample>=500){const fps=frames*1000/(now-sample),i=renderer.info;$('fps').textContent=Math.round(fps)+' FPS';$('tri').textContent=i.render.triangles.toLocaleString('nl-BE')+' tris';$('draw').textContent=i.render.calls+' calls';$('mem').textContent=i.memory.geometries+' geo / '+i.memory.textures+' tex';frames=0;sample=now;if(action)syncAnim()}});
}catch(e){sayFatal(e)}
function sayFatal(e){status.textContent='Studiofout: '+e.message;console.error(e)}
