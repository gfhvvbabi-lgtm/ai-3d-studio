import {buildCityPark} from './engine/city-park.mjs?v=8';
import {buildMushroomScout} from './engine/mushroom-scout.mjs?v=sculpt1';
import {mountWorkspace} from './engine/workspace-ui.mjs?v=pose2';
import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {TransformControls} from 'three/addons/controls/TransformControls.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {buildLevel} from './level-v101.js?v=launchkit1';
import {buildCrossedArmsCharacter} from './engine/crossed-arms-character.mjs?v=pose3';
import {buildHeritageLantern} from './engine/heritage-lantern.mjs';
import {buildTreeFrog} from './engine/tree-frog.mjs';
import {buildGoldenDuck} from './engine/golden-duck.mjs';
import {buildHyperGT} from './engine/hyper-gt.mjs?v=park1';
import {buildPhysicsLab} from './engine/physics-lab.mjs';
import {prepareMeshPicking} from './engine/fast-picking.mjs';
import {buildRobot} from './robot.js';
import {buildVilla} from './villa.js';
import {buildOak} from './engine/oak.mjs?v=park2';
import {buildGardenGame} from './garden-game.js';
import {AdaptiveQuality, summarizeFrames} from './engine/performance.mjs';
import {applyRenderProfile} from './engine/render-settings.mjs';
import {disposeScene} from './engine/resources.mjs';
import {createBoxBatches} from './engine/static-instances.mjs';
import {decodeLevel,gameExtras} from './engine/game-extras.mjs';
import {gameRules} from './engine/game-rules.mjs';
import {levelProps} from './engine/level-props.mjs?v=character1';
import {buildModeling, createModelMesh, parseModel} from './engine/modeling.mjs?v=character1';
import {characterParts, buildCharacter, poseClip} from './engine/character.mjs';
import {createProjectLibrary} from './engine/project-library.mjs?v=worldkit1';
import {BenchmarkReport} from './engine/benchmark-report.mjs';
import {BenchmarkRun, buildBenchmark} from './engine/benchmark.mjs';
import {readLocalGlb} from './engine/glb.mjs';

const $=id=>document.getElementById(id),view=$('view'),status=$('status');
try{
const workspaceUI=mountWorkspace();
const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.1,150);
const renderer=new T.WebGLRenderer({antialias:true});renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;renderer.shadowMap.type=T.PCFSoftShadowMap;view.append(renderer.domElement);
const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.maxDistance=80;controls.minDistance=.5;
const gizmo = new TransformControls(camera, renderer.domElement);
gizmo.setSize(0.85);
scene.add(gizmo.getHelper());
let suppressViewportTap = false;
gizmo.addEventListener('dragging-changed', event => { controls.enabled = !event.value; });
gizmo.addEventListener('mouseDown', () => { suppressViewportTap = true; });
gizmo.addEventListener('mouseUp', () => {
  modeling?.commitTransform(gizmo.object);
  queueMicrotask(() => { suppressViewportTap = false; });
});
function syncSnap() {
  const enabled = $('model-snap').checked;
  gizmo.setTranslationSnap(enabled ? 0.25 : null);
  gizmo.setRotationSnap(enabled ? Math.PI / 12 : null);
  gizmo.setScaleSnap(enabled ? 0.1 : null);
}
$('model-snap').onchange = syncSnap;
syncSnap();

function syncGizmo(object) {
  const mode = $('model-gizmo').value;
  if (!modeling || !object || mode === 'off') gizmo.detach();
  else {
    gizmo.setMode(mode);
    gizmo.attach(object);
  }
}
$('model-gizmo').onchange = () => syncGizmo(selected);

const hemi=new T.HemisphereLight(0xdcecff,0x535039,.85);scene.add(hemi);
const sun=new T.DirectionalLight(0xffe6c6,2.4);sun.position.set(-9,12,8);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,far:60});sun.shadow.normalBias=.025;scene.add(sun);
const rim=new T.DirectionalLight(0x75baff,2);rim.position.set(5,6,-5);rim.visible=false;scene.add(rim);
const studioFloor = new T.Mesh(new T.PlaneGeometry(200, 200),
  new T.ShadowMaterial({opacity:0.23}));
studioFloor.rotation.x = -Math.PI / 2;
studioFloor.position.y = -0.02;
studioFloor.receiveShadow = true;
studioFloor.visible = false;
scene.add(studioFloor);
const grid=new T.GridHelper(30,30);grid.visible=false;scene.add(grid);
const outline=new T.BoxHelper(new T.Object3D(),0x38bdf8);outline.visible=false;outline.material.depthTest=false;outline.renderOrder=999;scene.add(outline);
let level, modeling, cityPark;
let model,cleanup,project,mixer,clips=[],action,selected,parts=[],composer,bloom,night=false,cinema=false,exporting=false,importing=false;
let last, frameWindow = [], windowTime = 0, adaptive = new AdaptiveQuality();
let benchmark, benchmarkRun, benchmarkBuildMs, contextLost = false;
let benchmarkConfig;
const benchmarkReport = new BenchmarkReport();
const activeProfile = () => $('quality').value === 'adaptive' ? adaptive.profile : $('quality').value;
function say(t){status.textContent=t}
const lightingPresets = {
  workshop: {background:0x9db8c9, key:2.4, fill:0.85, rim:0, sun:0xffe6c6, edge:0x75baff, environment:0.55},
  product: {background:0x252d3b, key:3.2, fill:0.75, rim:1.55, sun:0xfff0df, edge:0xa5ccff, environment:0.95},
  dusk: {background:0x171526, key:2.65, fill:0.42, rim:2.4, sun:0xffa45a, edge:0x6588ff, environment:0.48},
  neon: {background:0x11131f, key:2.25, fill:0.45, rim:2.9, sun:0x78d8ff, edge:0xff78d3, environment:0.67},
};

function updateLighting() {
  cityPark?.setLanternsLit(night);
  const lightMode = $('model-lighting').value;
  const preset = project === 'modeling' ? lightingPresets[lightMode] : project === 'oak' ? lightingPresets[$('oak-lighting').value] : null;
  const portrait = project === 'pose' || project === 'mushroom';
  studioFloor.visible = portrait || project === 'oak' || Boolean(preset && lightMode !== 'workshop');
  const carStudio = project === 'sportcar' && $('hyper-light').value === 'product';
  const frog = project === 'frog';
  const lanternProject = project === 'lantern';
  const duckPreset = (project === 'duck' || frog || portrait) ? $('duck-light').value : null;
  scene.background = new T.Color((duckPreset === 'studio' ? (portrait?0x72a294:frog?0x152420:0x1d2b37) : carStudio ? 0x242b37 : preset?.background) ?? (cinema ? 0x101827 : night || project === 'neon' ? 0x17243d : lanternProject ? 0xd7dbe0 : 0x9db8c9));
  sun.color.setHex(preset?.sun ?? 0xffe6c6);
  rim.color.setHex(preset?.edge ?? 0x75baff);
  sun.intensity = duckPreset === 'studio' ? (portrait?1.9:frog?1.95:3.1) : carStudio ? (night ? 1.15 : 3.2) : preset ? preset.key * (night ? 0.5 : 1) : cinema ? 3 : night ? 0.25 : 2.4;
  hemi.intensity = preset?.fill ?? (cinema ? 0.65 : night ? 0.45 : 0.85);
  rim.intensity = duckPreset === 'studio' ? (portrait?0.65:frog?1.15:1.7) : carStudio ? 2 : preset?.rim ?? 2;
  rim.visible = duckPreset === 'studio' || carStudio || (preset ? preset.rim > 0 : cinema);
  scene.environmentIntensity = (duckPreset ? (duckPreset==='studio'?(portrait?0.68:frog?0.68:1.04):0.80) : carStudio ? 0.96 : project === 'sportcar' ? 0.79 : preset?.environment) ?? (night && !cinema ? 0.15 : project === 'robot' ? 0.8 : 0.35);
  $('light').setAttribute('aria-pressed', String(night));
  $('cinema').setAttribute('aria-pressed', String(cinema));
}
$('hyper-light').onchange = $('duck-light').onchange = updateLighting;
$('model-lighting').onchange = () => {
  if (project === 'modeling') grid.visible = $('model-lighting').value === 'workshop';
  updateLighting();
};

function resize(){const w=Math.max(1,view.clientWidth),h=Math.max(1,view.clientHeight);renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();if(composer){composer.setPixelRatio(Math.min(renderer.getPixelRatio(),1.25));composer.setSize(w,h)}}
function applyProfile(profile) {
  applyRenderProfile(renderer, sun, profile, window.devicePixelRatio || 1);
  $('quality-active').textContent = 'Actief: ' + profile;
  resize();
}

function quality() {
  adaptive = new AdaptiveQuality();
  windowTime = 0;
  frameWindow = [];
  if (benchmarkRun) {
    benchmarkRun = null;
    $('bench-result').textContent = 'Meting gestopt door wijziging van kwaliteit.';
  }
  applyProfile($('quality').value === 'adaptive' ? adaptive.profile : $('quality').value);
}

const cameraAngles = {
  threeQuarter: [0.65, 0.4, 1],
  front: [0, 0, 1],
  side: [1, 0, 0],
  top: [0, 1, 0.001],
};

function fit(obj, top = false, direction = cameraAngles.threeQuarter) {
  if (!obj) return;
  obj.updateWorldMatrix(true, true);
  const bounds = new T.Box3().setFromObject(obj);
  if (bounds.isEmpty()) return;
  const center = bounds.getCenter(new T.Vector3());
  const radius = Math.max(0.2, bounds.getBoundingSphere(new T.Sphere()).radius);
  const vertical = T.MathUtils.degToRad(camera.fov / 2);
  const horizontal = Math.atan(Math.tan(vertical) * camera.aspect);
  const framing = obj === model ? (project === 'sportcar' ? 0.79 : project === 'pose' ? 0.99 : 1.12) : 1.12;
  const distance = radius / Math.sin(Math.min(vertical, horizontal)) * framing;
  controls.target.copy(center);
  camera.position.copy(center).add(new T.Vector3(...(top ? cameraAngles.top : direction)).normalize().multiplyScalar(distance));
  controls.update();
}

function select(obj){modeling?.selected(obj);selected=obj;syncGizmo(obj);outline.visible=!!obj;if(obj)outline.setFromObject(obj);$('part').value=obj?.uuid||'';$('focus').disabled=!obj;$('selection').textContent=obj?(obj.name||obj.type)+' · '+obj.children.length+' subonderdelen':'Geen selectie'}
function listParts(){parts=[];if(project==='pose'||project==='lantern'||project==='duck'||project==='frog'){model.traverse(o=>{if(o.isGroup&&o!==model&&o.name)parts.push(o)})}else if(project==='character'){model.traverse(o=>{if(o.isGroup&&o.name.startsWith('Rig_'))parts.push(o)})}else if(project==='oak'){parts=model.children[0]?.children.slice() ?? [];}else if(project==='robot'){model.traverse(o=>{if(o.isGroup&&o.name)parts.push(o)})}else if((project==='level'||project==='neon')){parts=model.getObjectByName('Levelobjecten').children.slice()}else{parts=model.children.filter(o=>o.isGroup||o.isMesh||o.isInstancedMesh)}$('part').replaceChildren(new Option('Geen selectie',''));for(let i=0;i<parts.length;i++){const o=parts[i];let name=o.name||o.geometry?.type||o.type;let p=o;while(p&&p!==model){if(/ (1|-1)$/.test(p.name)){if(!/ (1|-1)$/.test(name))name+=' ('+(p.name.endsWith('-1')?'links':'rechts')+')';break}p=p.parent} $('part').add(new Option(name+' · '+(i+1),o.uuid))}select(null)}
function dispose() {
  if (!model) return;
  select(null);
  mixer?.stopAllAction();
  mixer?.uncacheRoot(model);
  mixer = action = null;
  clips = [];
  cleanup?.();
  cleanup = level = modeling = benchmark = benchmarkRun = cityPark = null;
  scene.remove(model);
  disposeScene(model);
  lantern = null;
}

function syncAnim(){const active=!!action;if(project==='duck')$('duck-motion').textContent=active?'Stop beweging':'Speel beweging';$('play').disabled=!active;$('seek').disabled=!active;$('speed').disabled=!active;$('play').textContent=active&&action.paused?'Afspelen':'Pauze';const duration=active?action.getClip().duration:0;$('seek').max=duration||1;$('seek').value=active?action.time:0;$('time').textContent=(active?action.time:0).toFixed(2)+' / '+duration.toFixed(2)+' s'}
function setAnim(){mixer?.stopAllAction();action=null;if(mixer&&$('anim').value!=='none'){action=mixer.clipAction(clips[Number($('anim').value)]);action.reset().play();action.setEffectiveTimeScale(Number($('speed').value));mixer.update(0)}if(project==='oak')$('oak-wind').textContent=action?'Wind stoppen':'Wind starten';syncAnim()}
let turntable = false, lantern;
function setTurntable(active) {
  turntable = active;
  controls.autoRotate = active;
  const button = $('model-turntable');
  button.setAttribute('aria-pressed', String(active));
  button.textContent = active ? 'Stop draaiplateau' : 'Start draaiplateau';
  $('lantern-spin').textContent = button.textContent;
  $('lantern-spin').setAttribute('aria-pressed',String(active));
  $('duck-spin').textContent = button.textContent;
  $('duck-spin').setAttribute('aria-pressed',String(active));
  $('hyper-spin').textContent = button.textContent;
  $('hyper-spin').setAttribute('aria-pressed',String(active));
  $('oak-spin').textContent = active ? 'Stop rotatie' : '360° rotatie';
}

function activateProject(id, label) {
  setTurntable(false);
  $('physics-panel').hidden = id !== 'physics';
  if (id === 'physics') $('physics-panel').open = true;
  if (id !== 'benchmark') prepareMeshPicking(model);
  $('lantern-panel').hidden = id !== 'lantern';
  if (id === 'lantern') {
    $('lantern-panel').open = true;
    $('lantern-light').textContent = 'Lamp uitzetten';
    $('lantern-light').setAttribute('aria-pressed','true');
  }
  $('duck-panel').hidden = !['duck','frog','pose','mushroom'].includes(id);
  $('duck-panel').querySelector('summary').textContent = id === 'mushroom' ? 'Spoorzoeker · paddenstoelpersonage' : id === 'pose' ? 'Personage · gekruiste armen' : id === 'frog' ? 'Boomkikker' : 'Gouden Eend';
  $('duck-motion').hidden = id !== 'duck';
  $('portrait-angle').hidden = id !== 'pose';
  $('frog-closeup').hidden = !['frog','pose','mushroom'].includes(id);
  $('frog-closeup').textContent = id !== 'frog' ? 'Gezicht van dichtbij' : 'Oog van dichtbij';
  if (['duck','frog','pose','mushroom'].includes(id)) {
    $('duck-panel').open = true;
    $('duck-motion').textContent = 'Speel beweging';
  }
  $('character-panel').hidden = id !== 'character';
  if (id === 'character') $('character-panel').open = true;
  $('hyper-panel').hidden = id !== 'sportcar';
  if (id === 'sportcar') $('hyper-panel').open = true;
  grid.visible = id === 'test' || (id === 'modeling' && $('model-lighting').value === 'workshop');
  $('benchmark').hidden = id !== 'benchmark';
  $('oak-panel').hidden = id !== 'oak';
  if(id === 'oak') $('oak-panel').open = true;
  if (id === 'benchmark') $('benchmark').open = true;
  $('anim').replaceChildren(new Option('Stilstaan', 'none'), ...clips.map(
    (clip, index) => new Option(clip.name || 'Animatie ' + (index + 1), index)
  ));
  $('anim').disabled = !clips.length;
  syncAnim();
  $('oak-wind').textContent='Wind starten';
  listParts();
  updateLighting();
  const park = id === 'stadspark';
  $('park-game-link').hidden = !park;
  controls.maxDistance = park ? 340 : id === 'benchmark' ? 350 : 80;
  camera.far = park || id === 'benchmark' ? 500 : 150;
  sun.position.set(...(park ? [-46,65,29] : [-9,12,8]));
  const shadowSpan=park ? 50 : 12;
  Object.assign(sun.shadow.camera,{left:-shadowSpan,right:shadowSpan,top:shadowSpan,bottom:-shadowSpan,far:park?180:60});
  sun.shadow.camera.updateProjectionMatrix();
  if (id === 'modeling' && !model.children.length) {
    camera.position.set(4, 3, 5);
    controls.target.set(0, 0.5, 0);
    controls.update();
  } else if (id === 'stadspark') fit(model,false,[.16,1,.48]);
  else if (id === 'pose') fit(model,false,[-0.60,0.09,1]);
  else if (id === 'mushroom' || id === 'paddenstoel') fit(model,false,[0.25,0.07,1]);
  else if (id === 'lantern') fit(model,false,[0.19,0.07,1]);
  else if (id === 'frog') fit(model.getObjectByName('Boomkikker'),false,[0.95,0.44,1]);
  else if (id === 'duck') fit(model.getObjectByName('Gouden eend'),false,[0.95,0.32,1]);
  else if (id === 'sportcar') fit(model,false,[1.15,0.46,1]);
  else fit(model, id === 'neon');
  camera.updateProjectionMatrix();
  workspaceUI.projectChanged(id,clips.length>0);
  say(id === 'garden' ? 'GARDEN QUEST · Start spel om je tuinmissie te beginnen' : id === 'neon' ? 'NEON ESCAPE · druk op Speeltest om te starten' : label);
}

let sharedLevel;
let characterDesign = '';
const poseRoles = ['head','torso','armL','armR','legL','legR'];
const poseStorageKey = 'ai-3d-studio.character-poses.v1';
const customPoses = new Map();
try {
  const stored = JSON.parse(localStorage.getItem(poseStorageKey) ?? '{}');
  for (const [id, motion] of Object.entries(stored)) {
    if (validPose(motion?.pose,motion?.seconds)) customPoses.set(id,motion);
  }
} catch (error) { console.warn('Opgeslagen karakterbewegingen niet beschikbaar',error); }
function validPose(pose,seconds) {
  return pose && Number.isFinite(seconds) && seconds >= 0.25 && seconds <= 20 &&
    poseRoles.every(role=>Number.isFinite(pose[role]) && Math.abs(pose[role])<=170) &&
    poseRoles.some(role=>pose[role]!==0);
}
function refreshPoseFields() {
  const stored = customPoses.get(characterDesign);
  for (const role of poseRoles) $('pose-'+role).value = stored?.pose[role] ?? 0;
  $('pose-seconds').value = stored?.seconds ?? 2;
}
function load(id) {
  if (exporting || importing) return;
  if (id === 'paddenstoel') return openBundledCharacter();
  if (id === 'imported') {
    $('project').value = project;
    return;
  }
  dispose();
  $('imported-project')?.remove();
  project = id;
  model = new T.Group();
  model.name = id;
  scene.add(model);
  if (id === 'stadspark') {
    cityPark = buildCityPark({model});
  } else if (id === 'villa') {
    cleanup = buildVilla({model, scene, renderer, boxBatches: createBoxBatches()});
  } else if (id === 'oak') {
    const result = buildOak({model,scene,renderer});
    cleanup = result.cleanup;
    clips = result.clips;
    mixer = new T.AnimationMixer(model);
    $('oak-stats').textContent = result.stats.leafCount.toLocaleString('nl-BE') + ' bladeren · ' + result.stats.branchCount.toLocaleString('nl-BE') + ' houtsegmenten · ' + (result.stats.woodTriangles+result.stats.leafTriangles).toLocaleString('nl-BE') + ' modeltris';
  } else if (id === 'physics') {
    level = buildPhysicsLab({model,say,refresh:listParts});
    cleanup = level.cleanup;
  } else if (id === 'character') {
    const picker=$('character-design');
    picker.replaceChildren(new Option('Robot — voorbeeld',''));
    let source;
    try {
      const library=createProjectLibrary(localStorage,parseModel);
      for (const design of library.list()) {
        if (design.count) picker.add(new Option(design.name,design.id));
      }
      source=characterDesign ? library.get(characterDesign) : null;
    } catch (error) { console.warn('Projectbibliotheek niet beschikbaar',error); }
    picker.value=source ? characterDesign : '';
    clips=buildCharacter(model,source?.objects ?? characterParts(),createModelMesh);
    const stored = customPoses.get(characterDesign);
    if (stored) clips.push(poseClip(model,stored.pose,stored.seconds));
    refreshPoseFields();
    mixer=new T.AnimationMixer(model);
  } else if (id === 'sportcar' || id === 'duck' || id === 'frog' || id === 'lantern' || id === 'pose' || id === 'mushroom') {
    if (id === 'lantern') lantern = buildHeritageLantern({model});
    else if (id === 'frog') buildTreeFrog({model});
    else if (id === 'pose') buildCrossedArmsCharacter({model});
    else if (id === 'mushroom') buildMushroomScout({model});
    else {
      clips = id === 'duck' ? buildGoldenDuck({model}) : buildHyperGT({model});
      mixer = new T.AnimationMixer(model);
    }
    const generator = new T.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    try {
      const environment = generator.fromScene(room,0.04);
      scene.environment = environment.texture;
      cleanup = () => {
        scene.environment = null;
        environment.dispose();
      };
    } finally {
      room.dispose();
      generator.dispose();
    }
  } else if (id === 'garden') {
    const villaCleanup = buildVilla({model, scene, renderer});
    level = buildGardenGame({model,camera,controls,say,fit:()=>fit(model),isBusy:()=>importing||exporting});
    const gardenCleanup=level.cleanup;
    cleanup=()=>{gardenCleanup();villaCleanup()};
  } else if (id === 'level' || id === 'neon') {
    let props;
    try { props = levelProps(localStorage); } catch (error) { console.warn('Projectbibliotheek niet beschikbaar', error); }
    level = buildLevel({
      props, game:gameRules, extras:gameExtras, sharedLevel,
      model, say, refresh: listParts, highlight: select, focusLevel: () => fit(model, true), neon: id === 'neon',
      isBusy: () => importing || exporting,
    });
    cleanup = level.cleanup;
  } else if (id === 'modeling') {
    modeling = buildModeling({model, scene, say, refresh: listParts, selectObject: select, frame: object => fit(object ?? model), isBusy: () => importing || exporting});
    cleanup = modeling.cleanup;
    const generator = new T.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    try {
      const environment = generator.fromScene(room, 0.04);
      scene.environment = environment.texture;
      cleanup = () => {
        modeling.cleanup();
        scene.environment = null;
        environment.dispose();
      };
    } finally {
      room.dispose();
      generator.dispose();
    }
    modeling.render();
  } else if (id === 'benchmark') {
    const target = Number($('bench-size').value);
    const mode = $('bench-mode').value;
    if (mode === 'mesh' && target > 50000) {
      $('bench-size').value = '50000';
    }
    const start = performance.now();
    benchmark = buildBenchmark(model, Number($('bench-size').value), mode);
    benchmarkBuildMs = performance.now() - start;
    cleanup = benchmark.cleanup;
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

async function openBundledCharacter() {
  importing = true;
  $('import').disabled = $('export').disabled = $('project').disabled = true;
  try {
    say('Paddenstoelpersonage laden…');
    const url = new URL('./assets/paddenstoelpersonage.glb', import.meta.url);
    const result = await new GLTFLoader().loadAsync(url.href);
    dispose();
    $('imported-project')?.remove();
    project = 'paddenstoel';
    model = result.scene;
    model.name = 'Paddenstoelpersonage';
    model.traverse(object => {
      if (object.isMesh) object.castShadow = true;
    });
    clips = result.animations;
    if (clips.length) mixer = new T.AnimationMixer(model);
    scene.add(model);
    activateProject(project, 'Paddenstoelpersonage · 3D-project');
  } catch (error) {
    $('project').value = project;
    say('Paddenstoelpersonage laden mislukt: ' + error.message);
  } finally {
    importing = false;
    $('import').disabled = $('export').disabled = $('project').disabled = false;
  }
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
    const data = await readLocalGlb(file);
    const result = await new GLTFLoader().parseAsync(data, '');
    dispose();
    project = 'imported';
    model = result.scene;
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
const ray=new T.Raycaster(),pointer=new T.Vector2(),touches=new Set();
ray.firstHitOnly=true;
let tap=null;
renderer.domElement.addEventListener('pointerdown',e=>{touches.add(e.pointerId);if(touches.size===1)tap={id:e.pointerId,x:e.clientX,y:e.clientY};else tap=null});
renderer.domElement.addEventListener('pointermove',e=>{if(tap&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>9)tap=null});
renderer.domElement.addEventListener('pointercancel',e=>{touches.delete(e.pointerId);tap=null});
renderer.domElement.addEventListener('pointerup',e=>{touches.delete(e.pointerId);if(!tap||tap.id!==e.pointerId)return;tap=null;if(suppressViewportTap||(!modeling&&!$('inspect').open)||level?.playing)return;const rect=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(pointer,camera);if(project!=='benchmark')prepareMeshPicking(model);const hit=ray.intersectObject(model,true)[0];let o=hit?.object;while(o&&o!==model&&!parts.includes(o))o=o.parent;select(o&&o!==model?o:null);modeling?.pickFace(hit)});
$('anim').onchange=setAnim;$('play').onclick=()=>{if(action){action.paused=!action.paused;syncAnim()}};$('speed').onchange=()=>action?.setEffectiveTimeScale(Number($('speed').value));$('seek').oninput=()=>{if(!action)return;action.paused=true;action.time=Math.min(Number($('seek').value),action.getClip().duration-.0001);mixer.update(0);syncAnim()};
$('quality').onchange=quality;$('project').onchange=()=>load($('project').value);$('reset').onclick=()=>project==='stadspark'?fit(model,false,[.16,1,.48]):fit(model);$('top').onclick=()=>fit(model,true);$('grid').onclick=()=>grid.visible=!grid.visible;$('light').onclick=()=>{night=!night;updateLighting()};
$('cinema').onclick=()=>{try{if(!composer){composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));bloom=new UnrealBloomPass(new T.Vector2(1,1),.7,.45,.75);composer.addPass(bloom);composer.addPass(new OutputPass());resize()}cinema=!cinema;updateLighting()}catch(e){cinema=false;updateLighting();say('Cinematic niet beschikbaar: '+e.message)}};
$('pose-build').onclick = () => {
  if (project !== 'character' || importing || exporting) return;
  const seconds = $('pose-seconds').valueAsNumber;
  const pose = Object.fromEntries(poseRoles.map(role=>[role,$('pose-'+role).valueAsNumber]));
  if (!validPose(pose,seconds)) return say('Kies minstens één hoek van −170° tot 170° en een duur van 0,25 tot 20 s.');
  customPoses.set(characterDesign,{pose,seconds});
  load('character');
  $('anim').value = String(clips.length-1);
  setAnim();
  try {
    localStorage.setItem(poseStorageKey,JSON.stringify(Object.fromEntries(customPoses)));
  } catch (error) { say('Beweging speelt af. Lokaal opslaan mislukt: '+error.message); }
};
$('character-design').onchange = () => {
  if (project !== 'character' || importing || exporting) return;
  characterDesign = $('character-design').value;
  load('character');
};
$('lantern-spin').onclick = () => {
  if (project==='lantern') setTurntable(!turntable);
};
$('lantern-detail').onclick = () => {
  if (project!=='lantern') return;
  setTurntable(false);
  fit(model.getObjectByName('Lantaarn'),false,[0.48,0.19,1]);
};
$('lantern-light').onclick = () => {
  if (project!=='lantern') return;
  const control=$('lantern-light'), lit=control.getAttribute('aria-pressed')!=='true';
  lantern.setLit(lit);
  control.setAttribute('aria-pressed',String(lit));
  control.textContent=lit?'Lamp uitzetten':'Lamp aanzetten';
};
$('duck-spin').onclick = () => {
  if (['duck','frog','pose','mushroom'].includes(project)) setTurntable(!turntable);
};
$('portrait-angle').onclick = () => {
  if (project !== 'pose') return;
  setTurntable(false);
  fit(model,false,[-0.60,0.09,1]);
};
$('frog-closeup').onclick = () => {
  if (!['frog','pose','mushroom'].includes(project)) return;
  setTurntable(false);
  if (project === 'pose') fit(model.getObjectByName('Gezicht'),false,[-0.46,0.06,1]);
  else if (project === 'mushroom') {
    fit(model,false,[.25,.04,1]);
    const offset = camera.position.clone().sub(controls.target).multiplyScalar(.49);
    controls.target.set(0,2.14,.20);
    camera.position.copy(controls.target).add(offset);
    controls.update();
  }
  else fit(model.getObjectByName('Oog rechts'),false,[0.85,0.21,1]);
};
$('duck-motion').onclick = () => {
  if (project !== 'duck') return;
  $('anim').value = action ? 'none' : '0';
  setAnim();
};
$('hyper-spin').onclick = () => {
  if (project === 'sportcar') setTurntable(!turntable);
};
$('hyper-rear').onclick = () => {
  if (project !== 'sportcar') return;
  setTurntable(false);
  fit(model,false,[1.15,0.46,-1]);
};
$('model-turntable').onclick = () => {
  if (project !== 'modeling' || !model.children.length) return say('Voeg eerst een object toe.');
  if (!turntable) fit(model);
  setTurntable(!turntable);
};
$('model-turn-speed').onchange = () => {
  controls.autoRotateSpeed = Number($('model-turn-speed').value);
};
controls.autoRotateSpeed = Number($('model-turn-speed').value);
$('model-angle').onchange = () => {
  if (project !== 'modeling') return;
  setTurntable(false);
  fit(model, false, cameraAngles[$('model-angle').value]);
};
$('model-png').onclick = () => {
  if (project !== 'modeling' || !model.children.length) return say('Voeg eerst een object toe.');
  if (contextLost) return say('PNG-export wacht op herstel van de grafische context.');
  const helpers = [grid, outline, gizmo.getHelper()];
  const visibility = helpers.map(object => object.visible);
  helpers.forEach(object => { object.visible = false; });
  try {
    if (cinema && composer && !($('quality').value === 'adaptive' && adaptive.profile === 'low')) {
      composer.render();
    } else renderer.render(scene, camera);
    renderer.domElement.toBlob(blob => {
      if (!blob) return say('PNG maken mislukt.');
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'studio-ontwerp.png';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      say('PNG aangemaakt');
    }, 'image/png');
  } catch (error) {
    say('PNG-export mislukt: ' + error.message);
  } finally {
    helpers.forEach((object, index) => { object.visible = visibility[index]; });
  }
};
async function exportGlbScene() {
  if (project === 'stadspark') {
    const exportRoot = new T.Group();
    exportRoot.name = model.name;
    try {
      buildCityPark({model:exportRoot, exportGeometry:true}).setLanternsLit(night);
      return await new GLTFExporter().parseAsync(exportRoot, {binary:true});
    } finally {
      disposeScene(exportRoot);
    }
  }
  if (project !== 'modeling') return new GLTFExporter().parseAsync(project==='physics'?model.clone():model, {binary:true, animations:clips});
  const exportRoot = model.clone();
  const copies = [];
  try {
    exportRoot.traverse(mesh => {
      if (!mesh.material?.wireframe) return;
      mesh.material = mesh.material.clone();
      mesh.material.wireframe = false;
      copies.push(mesh.material);
    });
    return await new GLTFExporter().parseAsync(exportRoot, {binary:true});
  } finally {
    copies.forEach(material => material.dispose());
  }
}
$('export').onclick=async()=>{if(exporting||importing)return;if(project==='benchmark'){say('Open een project voor GLB-export');return;}if(level?.playing){say('Stop de speeltest voor je exporteert');return;}exporting=true;$('import').disabled=true;$('export').disabled=true;$('project').disabled=true;const wasPaused=action?.paused; if(action)action.paused=true;try{say('GLB exporteren…');const data=await exportGlbScene();const url=URL.createObjectURL(new Blob([data],{type:'model/gltf-binary'}));const a=document.createElement('a');a.href=url;a.download=(project==='imported'?model.name:project)+'.glb';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);say('GLB aangemaakt')}catch(e){say('Exportfout: '+e.message)}finally{if(action)action.paused=wasPaused;exporting=false;$('import').disabled=false;$('export').disabled=false;$('project').disabled=false}};
new ResizeObserver(resize).observe(view);quality();
$('oak-lighting').onchange=updateLighting;
$('oak-wind').onclick=()=>{if(project!=='oak')return;if(action){$('anim').value='none';setAnim();$('oak-wind').textContent='Wind starten'}else{$('anim').value='0';setAnim();$('oak-wind').textContent='Wind stoppen'}};
$('oak-spin').onclick=()=>{if(project==='oak')setTurntable(!turntable)};
$('oak-trunk').onclick=()=>{if(project==='oak'){const trunk=model.children[0]?.children[0];select(trunk);fit(trunk)}};
const params = new URLSearchParams(location.search);
const requested = params.get('project');
if (params.get('play')==='1') {
  document.body.classList.add('studio-play-only');
  const back=document.createElement('a');
  back.href=location.pathname+'?project=level';
  back.textContent='Naar de studio';
  document.querySelector('header').append(back);
  sharedLevel=await decodeLevel(new URLSearchParams(location.hash.slice(1)).get('level'));
}
const initialProject = sharedLevel !== undefined ? (requested==='neon'?'neon':'level') : ['stadspark','paddenstoel','mushroom','pose','lantern','frog','duck','physics','character','sportcar','level','neon','robot','villa','test','garden','benchmark','modeling','oak'].includes(requested) ? requested : 'robot';
$('project').value = initialProject;
if (initialProject === 'paddenstoel') load('robot');
$('project').value = initialProject;
load(initialProject);
renderer.info.autoReset = false;

$('bench-start').onclick = () => {
  if (contextLost || importing || exporting) return;
  $('project').value = 'benchmark';
  load('benchmark');
  if (!benchmark) return;
  benchmarkConfig = {
    strategy: $('bench-mode').value,
    targetTriangles: Number($('bench-size').value),
    quality: activeProfile(),
    objectCount: benchmark.count,
    renderWidth: renderer.domElement.width,
    renderHeight: renderer.domElement.height,
    buildMs: Math.round(benchmarkBuildMs),
    startedAt: new Date().toISOString(),
  };
  benchmarkRun = new BenchmarkRun();
  $('bench-result').textContent = 'Meten… ' + benchmark.count + ' objecten';
};

function reportBenchmark(result, info) {
  const calls = info.render.calls;
  const triangles = info.render.triangles;
  benchmarkReport.add({...benchmarkConfig, ...result, calls, triangles});
  const label = benchmarkConfig.strategy + ' · ' + benchmarkConfig.quality +
    ' · ' + benchmarkConfig.targetTriangles.toLocaleString('nl-BE') + ' doeltris · ' +
    result.fps.toFixed(1) + ' FPS · p95 ' + result.p95.toFixed(1) + ' ms · ' +
    calls + ' calls · ' + triangles.toLocaleString('nl-BE') + ' getekende tris';
  $('bench-result').textContent = (result.stopped ? 'Gestopt wegens trage frames. ' : '') +
    label + ' · ' + benchmarkConfig.buildMs + ' ms scèneopbouw';
  const history = $('bench-history');
  const item = document.createElement('li');
  item.textContent = label + (result.stopped ? ' · afgebroken' : '');
  history.prepend(item);
  if (history.children.length > 20) history.lastElementChild.remove();
  $('bench-download').disabled = $('bench-copy').disabled = false;
}

const benchmarkJSON = () => JSON.stringify(benchmarkReport, null, 2);
$('bench-download').onclick = () => {
  const url = URL.createObjectURL(new Blob([benchmarkJSON()], {type: 'application/json'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'studio-benchmark.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};
$('bench-copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(benchmarkJSON());
    say('Meetrapport gekopieerd');
  } catch {
    say('Kopiëren is niet beschikbaar. Gebruik Download meetrapport.');
  }
};

function resetTiming() {
  last = undefined;
  frameWindow = [];
  windowTime = 0;
  if (benchmarkRun) {
    benchmarkRun = null;
    $('bench-result').textContent = 'Meting onderbroken.';
  }
}

document.addEventListener('visibilitychange', resetTiming);
renderer.domElement.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  contextLost = true;
  resetTiming();
  say('Grafische context verloren. Wacht op herstel of herlaad de studio.');
});
renderer.domElement.addEventListener('webglcontextrestored', () => {
  contextLost = false;
  resize();
  say('Grafische context hersteld. Herstart een onderbroken meting.');
});

renderer.setAnimationLoop(timestamp => {
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)cityPark?.updateAtmosphere(timestamp*.001);
  if (contextLost || document.hidden) return;
  const frame = last === undefined ? 0 : timestamp - last;
  last = timestamp;
  const dt = Math.min(frame / 1000, 0.05);
  mixer?.update(dt);
  level?.tick(dt);
  controls.autoRotate = turntable && !gizmo.dragging;
  controls.update(dt);
  benchmark?.update(camera);
  if (selected) outline.update();
  renderer.info.reset();
  if (cinema && composer && !(project === 'benchmark') &&
      !($('quality').value === 'adaptive' && adaptive.profile === 'low')) {
    try {
      composer.render();
    } catch (error) {
      cinema = false;
      updateLighting();
      say('Bloom uitgeschakeld: ' + error.message);
      renderer.render(scene, camera);
    }
  } else renderer.render(scene, camera);

  if (frame <= 0) return;
  const info = renderer.info;
  const result = benchmarkRun?.push(timestamp, frame);
  if (result) {
    benchmarkRun = null;
    reportBenchmark(result, info);
    if (result.stopped) {
      $('project').value = 'test';
      load('test');
      $('benchmark').hidden = false;
    }
  }
  frameWindow.push(frame);
  windowTime += frame;
  if (windowTime < 1000) return;
  const metrics = summarizeFrames(frameWindow);
  $('fps').textContent = Math.round(metrics.fps) + ' FPS';
  $('frame-time').textContent = metrics.p95.toFixed(1) + ' ms p95';
  $('tri').textContent = info.render.triangles.toLocaleString('nl-BE') + ' tris';
  $('draw').textContent = info.render.calls + ' calls';
  $('mem').textContent = info.memory.geometries + ' geo / ' + info.memory.textures + ' tex';
  windowTime = 0;
  frameWindow = [];
  if (!benchmarkRun && project !== 'benchmark' && $('quality').value === 'adaptive') {
    const profile = adaptive.sample(metrics);
    if (profile) applyProfile(profile);
  }
  if (action) syncAnim();
});
}catch(e){sayFatal(e)}
function sayFatal(e){status.textContent='Studiofout: '+e.message;console.error(e)}
