import * as T from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { setupRig } from './valley-avatar.mjs';
import { angleDelta, damp } from './preview/engine/park-motion.mjs';

export const villagers = [
  {height:.96,color:0x328cda,points:[[1,8.5],[1,13],[2.5,16]]},
  {height:1.27,color:0xe69621,points:[[-7.5,8.8]]},
  {height:1.11,color:0xa355d7,points:[[4,1.3],[8,1.6],[12,2]]},
  {height:1.39,color:0x2d9d64,points:[[-48,27],[-48,35]]},
  {height:1.19,color:0xdb699b,points:[[-45.7,23.2]]},
  {height:1.32,color:0x3da9b7,points:[[-49,9],[-49,5],[-48,-2],[-47,-5]]},
  {height:1.05,color:0xc2a134,points:[[34,-5],[39,-5.27],[42,-5.56]]},
  {height:1.21,color:0x7d70ea,points:[[52,-20],[52,-23],[53,-27]]},
  {height:1.44,color:0x387ca5,points:[[57.2,38.2]]},
];

export function validatePatrol(points,walk) {
  let [x,z]=points[0];
  let floor=walk.ground(x,z);
  if(!Number.isFinite(floor)||!walk.canWalk(x,z,floor))throw new Error('Kabouter start buiten loopgebied: '+points[0]);
  const path=[];
  for(const [tx,tz] of points.slice(1)) {
    const count=Math.ceil(Math.hypot(tx-x,tz-z)/.08);
    for(let i=1;i<=count;i++) {
      const px=T.MathUtils.lerp(x,tx,i/count),pz=T.MathUtils.lerp(z,tz,i/count);
      if(!walk.canWalk(px,pz,floor))throw new Error('Kabouterroute geblokkeerd bij '+[px,pz].map(n=>n.toFixed(2)).join(', '));
      floor=walk.ground(px,pz);
    }
    path.push([tx,tz]);
    x=tx;z=tz;
  }
  return [points[0],...path];
}

function recolorCap(texture,color) {
  const panel=document.createElement('canvas');
  panel.width=Math.min(512,texture.image.width);
  panel.height=Math.min(512,texture.image.height);
  const ctx=panel.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(texture.image,0,0,panel.width,panel.height);
  const pixels=ctx.getImageData(0,0,panel.width,panel.height);
  const target=color.clone();
  T.ColorManagement.workingToColorSpace(target,T.SRGBColorSpace);
  for(let i=0;i<pixels.data.length;i+=4) {
    const r=pixels.data[i],g=pixels.data[i+1],b=pixels.data[i+2];
    const weight=T.MathUtils.smoothstep(r-Math.max(g,b),25,90);
    if(!weight)continue;
    const shade=Math.min(1,r/205);
    pixels.data[i]=T.MathUtils.lerp(r,target.r*255*shade,weight);
    pixels.data[i+1]=T.MathUtils.lerp(g,target.g*255*shade,weight);
    pixels.data[i+2]=T.MathUtils.lerp(b,target.b*255*shade,weight);
  }
  ctx.putImageData(pixels,0,0);
  const variant=texture.clone();
  variant.source=new T.Source(panel);
  variant.needsUpdate=true;
  return variant;
}

export function buildVillagers(stage,original,walk,groundedBounds,shadow) {
  const crowd=villagers.map(({height,color,points},index)=>{
    const trail=validatePatrol(points,walk);
    const tint=new T.Color(color);
    const body=clone(original),actor=new T.Group();
    actor.name='Valleikabouter '+(index+1);
    const pose=setupRig(body);
    const scale=height/(groundedBounds.max.y-groundedBounds.min.y);
    const restY=-groundedBounds.min.y*scale;
    body.scale.setScalar(scale);body.position.y=restY;
    body.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const material=mesh.material;
      if(material.name==='Scarlet cloth') {
        mesh.material=material.clone();mesh.material.color.copy(tint);
      } else if(material.name==='Ivory and red surface pattern') {
        mesh.material=material.clone();mesh.material.map=recolorCap(material.map,tint);
      }
    });
    const contact=shadow.clone();
    contact.scale.setScalar(height/1.28);
    stage.add(contact,actor);
    actor.add(body);
    const [x,z]=trail[0];
    actor.position.set(x,walk.ground(x,z),z);
    return {actor,body,contact,pose,restY,trail,index,phase:index*.82,gait:0,
      speed:.83+(index%4)*.12,pause:1.2+(index%5)*.81,dir:1,next:1,heading:index*1.1};
  });
  return function update(dt,time,player) {
    for(const member of crowd) {
      const {actor,body,contact,pose,restY,trail,index}=member;
      const pos=actor.position;
      let moved=0;
      if(member.pause>0)member.pause-=dt;
      else if(trail.length>1) {
        const [tx,tz]=trail[member.next];
        const dx=tx-pos.x,dz=tz-pos.z,length=Math.hypot(dx,dz);
        if(length<.012) {
          if(member.next===0||member.next===trail.length-1) {
            member.dir*=-1;member.pause=2+index*.24;
          }
          member.next+=member.dir;
        } else {
          const step=Math.min(length,member.speed*dt);
          const x=pos.x+dx/length*step,z=pos.z+dz/length*step;
          const approaches=(other,radius)=>Math.hypot(x-other.x,z-other.z)<radius
            &&Math.hypot(x-other.x,z-other.z)<Math.hypot(pos.x-other.x,pos.z-other.z);
          if(!approaches(player,.63)&&!crowd.some(peer=>peer!==member&&approaches(peer.actor.position,.51))
            &&walk.canWalk(x,z,walk.ground(pos.x,pos.z))) {
            pos.x=x;pos.z=z;moved=step;
            member.heading+=angleDelta(member.heading,Math.atan2(dx,dz))*(1-Math.exp(-10*dt));
          }
        }
      }
      const floor=walk.ground(pos.x,pos.z);
      pos.y=damp(pos.y,floor,17,dt);
      actor.rotation.y=member.heading;
      const nearby=Math.hypot(pos.x-player.x,pos.z-player.z)<38;
      actor.visible=nearby;
      contact.visible=nearby;
      if(!nearby)continue;
      member.phase+=moved*9.3;
      member.gait=damp(member.gait,moved>0?.48:0,11,dt);
      body.position.y=restY+Math.abs(Math.sin(member.phase))*.021*member.gait+.007*Math.sin(time*1.7+index);
      pose(member.gait,member.phase,0,0,time+index*.92,.28);
      contact.position.set(pos.x,floor+.012,pos.z);
    }
  };
}
