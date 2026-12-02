import * as T from 'three';
import { buildFrogPlayer, FROG_SCALE, HopCycle } from './preview/engine/frog-hops.mjs';

export const WORLD_LOOP = 32;
const TAU = Math.PI * 2;
const up = new T.Vector3(0, 1, 0);
const ease = t => t * t * (3 - 2 * t);
const mod = (x, y) => ((x % y) + y) % y;

export function bakeMotion(nodes, update, hz = 16) {
  const count = WORLD_LOOP * hz;
  const times = Array.from({length:count+1}, (_,i)=>i/hz);
  const properties = ['position', 'quaternion', 'scale'];
  const values = nodes.map(()=>[[],[],[]]);
  times.forEach(t=>{
    update(t===WORLD_LOOP?0:t);
    nodes.forEach((node,i)=>{
      properties.forEach((key,j)=>values[i][j].push(...node[key].toArray()));
    });
  });
  const result = nodes.flatMap((node,i)=>properties.flatMap((key,j)=>{
    const data=values[i][j], width=key==='quaternion'?4:3;
    if(!data.some((value,k)=>Math.abs(value-data[k%width])>1e-6))return [];
    const Track=key==='quaternion'?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack;
    return [new Track(node.uuid+'.'+key,times,data).optimize()];
  }));
  update(0);
  return result;
}

// Each animal traverses its own small track and stands to forage between trips.
export function animateFarmAnimal({type,index,root,body,head,tail,neck,legs,legHeight}) {
  const bird=type===3, sheep=type===1;
  const offset=index*2.37+type*1.07;
  const radius=bird?.31:.51;
  const path=new T.CatmullRomCurve3(Array.from({length:8},(_,i)=>{
    const a=TAU*i/8;
    return new T.Vector3(radius*Math.sin(a),0,radius*.73*Math.cos(a));
  }),true);
  const length=path.getLength();
  const phases=bird?[0,.5]:[0,.5,.25,.75];
  const baseBody=body.position.y, baseHead=head.position.y;
  const baseHeadZ=head.position.z;
  const hip=new T.Vector3(), knee=new T.Vector3(), ankle=new T.Vector3();
  const axis=new T.Vector3(), chest=new T.Vector3();
  function pointSegment(mesh,start,end) {
    axis.subVectors(end,start);
    mesh.position.copy(start);
    mesh.scale.y=axis.length();
    mesh.quaternion.setFromUnitVectors(up,axis.normalize());
  }
  return bakeMotion([root,body,head,tail,neck,...legs.flatMap(leg=>[leg.upper,leg.lower,leg.foot])],time=>{
    const t=mod(time+offset,WORLD_LOOP);
    const trip=Math.floor(t/8), local=t-trip*8;
    const walking=Math.min(local/2.5,1);
    const progress=ease(walking);
    const pathT=(trip+progress)/4%1;
    const p=path.getPointAt(pathT), d=path.getTangentAt(pathT);
    root.position.copy(p);
    root.quaternion.setFromAxisAngle(up,Math.atan2(d.x,d.z));
    const weight=Math.sin(Math.PI*walking);
    const distance=progress*length/4;
    const stride=length/(bird?24:12);
    const duty=bird?.61:.69;
    const breathing=Math.sin(time*TAU*(bird?28:12)/WORLD_LOOP+offset);
    const stridePhase=distance/stride*TAU;
    body.position.y=baseBody+.009*breathing+Math.cos(stridePhase*2)*.012*weight;
    body.rotation.z=Math.sin(stridePhase)*.04*weight;
    for(const [i,leg] of legs.entries()) {
      // The stance foot moves backwards in local space as the body advances.
      const phase=mod(distance/stride+phases[i],1);
      const swing=Math.max(0,(phase-duty)/(1-duty));
      const reach=(phase<duty?.5-phase/duty:ease(swing)-.5)*duty*stride*weight;
      const lift=Math.sin(swing*Math.PI)*legHeight*(bird?.35:.18)*weight;
      leg.foot.position.set(leg.x,lift,leg.z+reach);
      hip.set(leg.x,body.position.y+.027,leg.z);
      ankle.copy(leg.foot.position);
      ankle.y+=bird?.025:.041;
      const dy=ankle.y-hip.y,dz=ankle.z-hip.z,span=Math.hypot(dy,dz);
      const halfLeg=legHeight*.53;
      const bend=leg.bend*Math.sqrt(Math.max(0,halfLeg*halfLeg-span*span*.25));
      knee.set(leg.x,(hip.y+ankle.y)*.5-dz/span*bend,(hip.z+ankle.z)*.5+dy/span*bend);
      pointSegment(leg.upper,hip,knee);
      pointSegment(leg.lower,knee,ankle);
    }
    const ground=ease(T.MathUtils.clamp((local-2.7)/.6,0,1))*ease(T.MathUtils.clamp((7.35-local)/.6,0,1));
    const chew=Math.sin((local-3)*TAU*(bird?3.7:sheep?1.65:1.35)+offset);
    head.position.y=baseHead-ground*(bird?.15:baseHead-(sheep?.18:.23))+body.position.y-baseBody;
    head.position.z=baseHeadZ+ground*(bird?.071:.23)+(bird?.046:0)*Math.sin(stridePhase)*weight;
    head.rotation.x=ground*((bird?.77:.49)+(bird?.22:.044)*chew);
    head.rotation.y=(1-ground)*Math.sin(time*TAU*3/WORLD_LOOP+offset)*.14;
    chest.set(0,body.position.y+(bird?.12:.25),baseHeadZ*.67);
    pointSegment(neck,chest,head.position);
    tail.rotation.set(.07*breathing,.35*Math.sin(time*TAU*17/WORLD_LOOP+offset)*(.3+.7*weight),0);
  });
}

export function animatePondFrog(area, heightAt) {
  const anchor=new T.Group();
  anchor.name='Boomkikker · visvijver';
  anchor.userData.worldObject=true;
  const route=[[62.1,8.5],[62.35,8.6],[62.51,8.85],[62.35,9.12],[62.08,9.01],[61.96,8.72]];
  const [x0,z0]=route[0];
  const y0=heightAt(x0,z0);
  anchor.position.set(x0,y0,z0);
  area.add(anchor);
  const {frog,pose}=buildFrogPlayer(anchor);
  const factor=1.30;
  frog.scale.setScalar(FROG_SCALE*factor);
  const footOffset=frog.position.y*factor;
  const nodes=[];
  frog.traverse(node=>nodes.push(node));
  const jumps=[];
  for(let i=0;i<route.length;i++) {
    const [x,z]=route[i], [endX,endZ]=route[(i+1)%route.length];
    const yaw=Math.atan2(endX-x,endZ-z);
    jumps.push({x,z,endX,endZ,yaw,start:1+i*5});
  }
  return bakeMotion(nodes,t=>{
    const id=jumps.findLastIndex(jump=>t>=jump.start);
    const j=jumps[Math.max(0,id)];
    const {x,z,endX,endZ,yaw,start}=j;
    const cycle=new HopCycle();
    cycle.begin(.67,yaw,false);
    const elapsed=t-start;
    if(id<0)cycle.phase='idle';
    else cycle.update(elapsed);
    const airborne=cycle.phase==='air', arrived=id>=0&&elapsed>=.103+cycle.flightTime;
    const fraction=airborne?cycle.poseTime:arrived?1:0;
    const px=T.MathUtils.lerp(x,endX,fraction),pz=T.MathUtils.lerp(z,endZ,fraction);
    frog.position.set(px-x0,heightAt(px,pz)-y0+footOffset+cycle.height*factor,pz-z0);
    const untilNext=id===jumps.length-1?WORLD_LOOP:jumps[id+1].start;
    const previous=jumps[(id+jumps.length)%jumps.length].yaw;
    const next=jumps[(id+1)%jumps.length].yaw;
    const turn=ease(T.MathUtils.clamp(1-(untilNext-t)/.8,0,1));
    const direct=id<0?jumps[0].yaw:previous;
    const delta=Math.atan2(Math.sin(next-direct),Math.cos(next-direct));
    frog.quaternion.setFromAxisAngle(up,direct+delta*turn);
    pose(cycle,t);
  },24);
}
