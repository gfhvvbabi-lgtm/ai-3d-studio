import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {buildVilla} from './villa.js';
const $=id=>document.getElementById(id),view=$('view'),status=$('status');
try{
const scene=new T.Scene();scene.background=new T.Color(0x9db8c9);const camera=new T.PerspectiveCamera(42,1,.1,150);
const renderer=new T.WebGLRenderer({antialias:true});renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;renderer.shadowMap.type=T.PCFSoftShadowMap;view.append(renderer.domElement);
const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.maxDistance=80;controls.minDistance=2;
const hemi=new T.HemisphereLight(0xdcecff,0x535039,.85);scene.add(hemi);const sun=new T.DirectionalLight(0xffe6c6,2.4);sun.position.set(-9,12,8);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,far:60});sun.shadow.normalBias=.025;scene.add(sun);
let model,cleanup,project;const grid=new T.GridHelper(30,30);grid.visible=false;scene.add(grid);
function reset(top=false){const aspect=camera.aspect;const d=Math.max(22,18/aspect);camera.position.set(top?0:d*.65,top?d*1.4:d*.55,top?.01:d);controls.target.set(0,1,1);controls.update()}
function dispose(){if(!model)return;cleanup?.();const gs=new Set(),ms=new Set(),ts=new Set();model.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.material){for(const m of [].concat(o.material)){ms.add(m);for(const v of Object.values(m))if(v?.isTexture)ts.add(v)}}});gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());ts.forEach(t=>t.dispose());scene.remove(model)}
function load(id){dispose();project=id;model=new T.Group();scene.add(model);cleanup=null;if(id==='villa')cleanup=buildVilla({model,scene,renderer});else{const mesh=new T.Mesh(new T.TorusKnotGeometry(1,.3,128,24),new T.MeshStandardMaterial({color:0x168fc1,metalness:.45,roughness:.25}));mesh.position.y=1.5;mesh.castShadow=true;model.add(mesh)}grid.visible=id!=='villa';reset();status.textContent=id==='villa'?'Villa • 3D-project':'Testobject • 3D-project'}
function resize(){const w=view.clientWidth,h=Math.max(1,view.clientHeight);renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix()}
function quality(){const q=$('quality').value;const settings={low:[1,512],medium:[1.25,1024],high:[1.75,2048],ultra:[2,4096]}[q];renderer.setPixelRatio(Math.min(devicePixelRatio,settings[0]));renderer.shadowMap.enabled=q!=='low';sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(settings[1],settings[1]);resize()}
$('quality').onchange=quality;$('project').onchange=()=>load($('project').value);$('reset').onclick=()=>reset();$('top').onclick=()=>reset(true);$('grid').onclick=()=>grid.visible=!grid.visible;$('light').onclick=()=>{const night=scene.background.getHex()!==0x17243d;scene.background.set(night?0x17243d:0x9db8c9);sun.intensity=night?.25:2.4;hemi.intensity=night?.45:.85;scene.environmentIntensity=night?.15:.35};
$('export').onclick=async()=>{try{status.textContent='Exporteren…';const data=await new GLTFExporter().parseAsync(model,{binary:true});const url=URL.createObjectURL(new Blob([data],{type:'model/gltf-binary'}));const a=document.createElement('a');a.href=url;a.download=project+'.glb';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);status.textContent='GLB aangemaakt'}catch(e){status.textContent='Exportfout: '+e.message}};
new ResizeObserver(resize).observe(view);quality();load('villa');renderer.setAnimationLoop(()=>{controls.update();renderer.render(scene,camera)}); 
}catch(e){status.textContent='Fout: '+e.message}
