import * as T from 'three';
const targets=[[-4.2,3.35],[-2.15,3.35],[2.15,3.35],[4.3,3.35],[-3.6,5.65],[2.5,6.0]];
const tap=[5.25,5.85],home=[0,1.85],spawn=[0,6.35];
const obstacles=[[0,-1.7,3.6,2.6],[-3.1,2.1,1.55,.625],[3.1,2.1,1.55,.625],[3.5,4.5,.9,.36],[-5,4.8,.22,.22],[-1.05,5.4,.15,.15],[1.05,5.4,.15,.15]];
for(const s of [-1,1])for(let i=0;i<5;i++)obstacles.push([s*(1.4+i*.87),7.1,.42,.42]);
const radius=.23;
function canMove(x,z){return Math.abs(x)<=5.7&&z>=1.35&&z<=7.5&&!obstacles.some(([a,b,w,d])=>Math.abs(x-a)<w+radius&&Math.abs(z-b)<d+radius)}
export function buildGardenGame({model,camera,controls,say,fit,isBusy}){
const panel=document.getElementById('garden-game'),$=id=>document.getElementById(id);
const world=new T.Group();world.name='Garden Quest';model.add(world);
const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.72,...extra});
const green=mat(0x39824a),soil=mat(0x835134),dry=mat(0xb68b49),petal=mat(0xf8ce53),water=mat(0x42caff,{emissive:0x1487ff,emissiveIntensity:.7}),white=mat(0xf4eee2),blue=mat(0x197eaf),skin=mat(0xdca47b),boots=mat(0x483a32),metal=mat(0x657481,{metalness:.6,roughness:.3}),glow=mat(0x6ef9a0,{emissive:0x28d86c,emissiveIntensity:.65});
function mesh(p,g,m,x=0,y=0,z=0){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;p.add(o);return o}
function box(p,w,h,d,m,x=0,y=0,z=0){return mesh(p,new T.BoxGeometry(w,h,d),m,x,y,z)}
function ball(p,r,m,x=0,y=0,z=0){return mesh(p,new T.SphereGeometry(r,12,8),m,x,y,z)}
function cylinder(p,r,h,m,x=0,y=0,z=0){return mesh(p,new T.CylinderGeometry(r,r,h,12),m,x,y,z)}
function group(p,x,y,z,name){const g=new T.Group();g.name=name;g.position.set(x,y,z);p.add(g);return g}
function ring(p,r,m,x=0,y=0,z=0){const o=mesh(p,new T.TorusGeometry(r,.025,8,32),m,x,y,z);o.rotation.x=-Math.PI/2;return o}
const plants=targets.map(([x,z],i)=>{const p=group(world,x,.06,z,'Plant '+(i+1));cylinder(p,.29,.12,soil,0,.06);const stem=cylinder(p,.027,.38,dry,0,.27);const flower=group(p,0,.49,0,'Bloem');for(let j=0;j<5;j++){const a=j*Math.PI*2/5;ball(flower,.09,petal,Math.cos(a)*.11,0,Math.sin(a)*.11)}ball(flower,.065,soil,0,.03,0);flower.scale.setScalar(.58);const marker=ring(p,.43,water,0,.05);return {p,stem,flower,marker,done:false}});
const faucet=group(world,tap[0],.06,tap[1],'Waterstation');cylinder(faucet,.27,.12,metal,0,.06);cylinder(faucet,.09,.65,metal,0,.38);box(faucet,.33,.13,.16,metal,.1,.7);cylinder(faucet,.065,.17,metal,.23,.62);ring(faucet,.48,water,0,.03);ball(faucet,.085,water,.23,.42);
const exit=group(world,home[0],.15,home[1],'Finish');const exitRing=ring(exit,.48,glow);exit.visible=false;
const player=group(world,spawn[0],.14,spawn[1],'Tuinman');box(player,.34,.43,.22,blue,0,.58);ball(player,.145,skin,0,.94);cylinder(player,.21,.045,white,0,1.04);cylinder(player,.13,.09,white,0,1.10);
const legs=[],arms=[];for(const s of [-1,1]){const l=group(player,s*.105,.36,0,'Been');box(l,.13,.27,.14,boots,0,-.12);box(l,.16,.09,.23,boots,0,-.26,.045);legs.push(l);const a=group(player,s*.22,.77,0,'Arm');box(a,.11,.29,.13,blue,0,-.12);ball(a,.065,skin,0,-.29);arms.push(a)}
const can=group(arms[1],.11,-.29,.04,'Gieter');cylinder(can,.105,.18,water,0,0);box(can,.05,.05,.22,water,0,.035,.15);ring(can,.075,metal,0,.12,0).rotation.x=0;
const drops=Array.from({length:16},(_,i)=>{const o=ball(world,.035,water);o.visible=false;return {o,i}});
let playing=false,finished=false,elapsed=0,charges=3,done=0,step=0,burst=null,disposed=false,best=0;
try{best=Number(localStorage.getItem('garden.quest.best'))||0}catch{}
const pressed=new Map(),vectors={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
function near(x,z){return Math.hypot(player.position.x-x,player.position.z-z)}
function nearest(){return plants.filter(p=>!p.done&&near(p.p.position.x,p.p.position.z)<.83).sort((a,b)=>near(a.p.position.x,a.p.position.z)-near(b.p.position.x,b.p.position.z))[0]}
function report(){const left=Math.max(0,Math.ceil(100-elapsed));$('garden-hud').textContent=done+'/6 planten · 💧 '+charges+'/3 · '+left+' s'+(best?' · Record '+best+' s':'');const p=nearest();$('garden-action').textContent=near(...tap)<.9?'Bijvullen':p?'Water geven':'Water geven';$('garden-action').disabled=!playing||finished||(!p&&near(...tap)>=.9);$('garden-hint').textContent=finished?(done===6&&near(...home)<.9?'Gewonnen!':'Tijd voorbij. Probeer opnieuw.'):done===6?'Alle planten verzorgd! Ga naar de voordeur.':near(...tap)<.9?'Vul je gieter bij.':p?(charges?'Geef deze plant water.':'Je gieter is leeg. Zoek de waterkraan.'):charges?'Loop naar een blauw gemarkeerde plant.':'Loop naar de blauwe waterkraan rechts in de tuin.'}
function cameraStep(dt,instant=false){const pos=player.position;const d=Math.max(5.5,3.8/Math.max(.35,camera.aspect));const target=new T.Vector3(pos.x,.6,pos.z-.65);const eye=target.clone().add(new T.Vector3(0,d*.85,d*.85));const k=instant?1:1-Math.exp(-dt*6);controls.target.lerp(target,k);camera.position.lerp(eye,k)}
function reset(){elapsed=done=step=0;charges=3;finished=false;burst=null;pressed.clear();player.position.set(spawn[0],.14,spawn[1]);player.rotation.y=0;[...legs,...arms].forEach(l=>l.rotation.x=0);for(const p of plants){p.done=false;p.stem.material=dry;p.flower.scale.setScalar(.58);p.marker.material=water}drops.forEach(d=>d.o.visible=false);exit.visible=false;report()}
function start(){if(isBusy())return;reset();playing=true;controls.enabled=false;panel.open=true;$('garden-controls').hidden=false;$('garden-start').textContent='Stop spel';cameraStep(0,true);report();say('Garden Quest · verzorg zes planten en ga naar huis')}
function stop(){playing=false;pressed.clear();controls.enabled=true;$('garden-controls').hidden=true;$('garden-start').textContent='Start spel';if(!disposed)fit();say('Garden Quest · klaar om te spelen')}
function act(){if(!playing||finished)return;if(near(...tap)<.9){charges=3;report();return}const p=nearest();if(!p||!charges)return;charges--;done++;p.done=true;p.stem.material=green;p.flower.scale.setScalar(1.3);p.marker.material=glow;burst={x:p.p.position.x,z:p.p.position.z,t:0};if(done===6)exit.visible=true;report()}
function tick(dt){if(!playing)return;cameraStep(dt);if(finished)return;elapsed+=dt;if(elapsed>=100){finished=true;pressed.clear();report();say('Garden Quest · tijd voorbij');return}let x=0,z=0;for(const dir of new Set(pressed.values())){x+=vectors[dir][0];z+=vectors[dir][1]}const len=Math.hypot(x,z);if(len){x/=len;z/=len;const nx=player.position.x+x*2.7*dt,nz=player.position.z+z*2.7*dt;if(canMove(nx,player.position.z))player.position.x=nx;if(canMove(player.position.x,nz))player.position.z=nz;player.rotation.y=Math.atan2(x,z);step+=dt*10;for(let i=0;i<2;i++){legs[i].rotation.x=Math.sin(step+i*Math.PI)*.48;arms[i].rotation.x=-legs[i].rotation.x*.65}}else{for(const l of [...legs,...arms])l.rotation.x*=Math.exp(-dt*12)}
if(burst){burst.t+=dt;for(const d of drops){const a=d.i*2.399;const t=burst.t;d.o.visible=t<.75;d.o.position.set(burst.x+Math.cos(a)*t*.55,.6+t*1.5-t*t*3,burst.z+Math.sin(a)*t*.55)}if(burst.t>=.75)burst=null}
if(done===6&&near(...home)<.85){finished=true;pressed.clear();const result=Math.ceil(elapsed);if(!best||result<best){best=result;try{localStorage.setItem('garden.quest.best',String(best))}catch{}}say('Gewonnen! Alle planten verzorgd in '+result+' seconden.')}
report()}
const pad=$('garden-pad');pad.onpointerdown=e=>{const b=e.target.closest('[data-garden]');if(!b||!playing||finished)return;e.preventDefault();b.setPointerCapture(e.pointerId);pressed.set(e.pointerId,b.dataset.garden)};const release=e=>pressed.delete(e.pointerId);pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=release;
const keys={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',a:'left',s:'down',d:'right'};
function down(e){if(!playing||finished||/^(INPUT|SELECT|BUTTON)$/.test(e.target.tagName))return;if(keys[e.key]){e.preventDefault();pressed.set(e.key,keys[e.key])}else if(e.key===' '){e.preventDefault();if(!e.repeat)act()}}
const up=e=>pressed.delete(e.key),blur=()=>pressed.clear();window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',blur);
$('garden-start').onclick=()=>playing?stop():start();$('garden-action').onclick=act;panel.hidden=false;panel.open=true;reset();
return {tick,get playing(){return playing},cleanup(){disposed=true;playing=false;controls.enabled=true;pressed.clear();panel.hidden=true;window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur)}};
}
