import {DataTexture, Group, Sprite, SpriteMaterial} from 'three';

export const events = ['coin','lastCoin','checkpoint','hit','finish'];
export const conditions = ['always','noHit','allCoins'];
export const actions = ['message','time','score','gate'];

export function validateEvents(rules) {
  return Array.isArray(rules) && rules.length<=8 && rules.every(rule=>rule &&
    events.includes(rule.event) && conditions.includes(rule.condition) && actions.includes(rule.action) &&
    (rule.action==='message' ? typeof rule.value==='string' && rule.value.trim().length>0 && rule.value.length<=100 :
      rule.action==='gate' || Number.isInteger(rule.value) && rule.value>=1 && rule.value<=999));
}

export function matchingEvents(rules, event, context) {
  return rules.filter(rule=>rule.event===event &&
    (rule.condition==='always' || rule.condition==='noHit' && context.hits===0 ||
      rule.condition==='allCoins' && context.allCoins));
}

const palette={coin:0xffd26a,lastCoin:0x8cfacb,checkpoint:0xc298ff,hit:0xff666d,finish:0x6ee5ff};
const notes={coin:[670,900],lastCoin:[620,780,1050],checkpoint:[430,570,725],hit:[160,105],finish:[520,650,780,1040]};
let audio;
export function beginGameAudio() {
  try {
    const Context=globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Context) return;
    audio ??= new Context();
    void audio.resume().catch(()=>{});
  } catch {}
}
function playSound(event) {
  if (audio?.state!=='running') return;
  for (const [index,note] of (notes[event] ?? []).entries()) {
    const start=audio.currentTime+index*0.075;
    const oscillator=audio.createOscillator(), gain=audio.createGain();
    oscillator.type=event==='hit'?'triangle':'sine';
    oscillator.frequency.value=note;
    gain.gain.setValueAtTime(0.001,start);
    gain.gain.exponentialRampToValueAtTime(0.085,start+0.016);
    gain.gain.exponentialRampToValueAtTime(0.001,start+0.11);
    oscillator.connect(gain);gain.connect(audio.destination);
    oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
    oscillator.start(start);oscillator.stop(start+0.115);
  }
}

export function gameEffects() {
  const size=32, pixels=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    const distance=Math.hypot(x-15.5,y-15.5)/15.5;
    const i=(y*size+x)*4;
    pixels[i]=pixels[i+1]=pixels[i+2]=255;
    pixels[i+3]=Math.round(255*Math.max(0,1-distance)**2);
  }
  const texture=new DataTexture(pixels,size,size);
  texture.needsUpdate=true;
  const root=new Group();
  const sprites=Array.from({length:18},()=>{
    const sprite=new Sprite(new SpriteMaterial({map:texture,transparent:true,depthWrite:false}));
    sprite.visible=false;
    root.add(sprite);
    return {sprite,age:1,dx:0,dz:0};
  });
  let next=0;
  return {
    root,
    emit(event,x,z,muted) {
      if (!muted) playSound(event);
      for(let index=0;index<6;index++){
        const particle=sprites[next++%sprites.length];
        const angle=index*Math.PI/3;
        particle.age=0;particle.dx=Math.cos(angle)*0.68;particle.dz=Math.sin(angle)*0.68;
        particle.sprite.material.color.setHex(palette[event]);
        particle.sprite.material.opacity=1;
        particle.sprite.position.set(x,0.36,z);
        particle.sprite.scale.setScalar(0.31);
        particle.sprite.visible=true;
      }
    },
    tick(dt) {
      for(const particle of sprites){
        if(!particle.sprite.visible) continue;
        particle.age+=dt;
        const {sprite,age,dx,dz}=particle;
        if(age>=0.58){sprite.visible=false;continue;}
        sprite.position.x+=dx*dt;
        sprite.position.z+=dz*dt;
        sprite.position.y+=dt*1.35;
        sprite.material.opacity=1-age/0.58;
      }
    },
    reset() {for(const {sprite} of sprites)sprite.visible=false;},
    dispose() {
      texture.dispose();
      for(const {sprite} of sprites)sprite.material.dispose();
    },
  };
}

const maxLevelBytes=800000;
const maxToken=48000;

async function* streamChunks(stream) {
  const reader=stream.getReader();
  try {
    while(true){
      const {done,value}=await reader.read();
      if(done)return;
      yield value;
    }
  } finally {await reader.cancel();reader.releaseLock();}
}

export async function encodeLevel(level) {
  const bytes=new TextEncoder().encode(JSON.stringify(level));
  if(bytes.length>maxLevelBytes)throw new Error('Dit level is te groot voor een speellink.');
  const stream=new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
  const packed=new Uint8Array(await new Response(stream).arrayBuffer());
  let raw='';
  for(let i=0;i<packed.length;i+=4096)raw+=String.fromCharCode(...packed.subarray(i,i+4096));
  const token=btoa(raw).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  if(token.length>maxToken)throw new Error('Dit level is te groot voor een speellink. Gebruik Download level.');
  return token;
}

export async function decodeLevel(token) {
  if(!token || token.length>maxToken || !/^[A-Za-z0-9_-]+$/.test(token))throw new Error('Ongeldige speellink.');
  const packed=Uint8Array.from(atob(token.replaceAll('-','+').replaceAll('_','/')),character=>character.charCodeAt(0));
  const decoder=new TextDecoder('utf-8',{fatal:true});
  const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'));
  let length=0,text='';
  for await(const chunk of streamChunks(stream)){
    length+=chunk.byteLength;
    if(length>maxLevelBytes)throw new Error('Dit level is te groot.');
    text+=decoder.decode(chunk,{stream:true});
  }
  return JSON.parse(text+decoder.decode());
}

export const gameExtras = {validateEvents,matchingEvents,gameEffects,beginGameAudio,encodeLevel};
