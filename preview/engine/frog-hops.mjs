import * as T from 'three';
import {buildTreeFrog} from './tree-frog.mjs?v=hop1';

const mix=(from,to,t)=>from+(to-from)*t;
const ease=t=>t*t*(3-2*t);
const clamp=t=>Math.max(0,Math.min(1,t));

export const FROG_SCALE=.041;
export class HopCycle {
  constructor() {
    this.phase='idle';this.time=0;this.height=0;this.distance=0;this.heading=0;this.strong=false;
    this.duration=1;this.poseTime=0;
  }
  begin(strength,heading,leap){
    this.strong=leap;
    this.heading=heading;
    this.flightTime=leap?.54:mix(.29,.39,strength);
    this.apex=leap?.29:mix(.030,.096,strength);
    this.range=leap?mix(.23,1.06,strength):mix(.11,.57,strength);
    this.phase='load';this.time=0;this.duration=leap?.139:.103;
  }
  update(dt) {
    this.distance=0;
    while(dt>1e-8 && this.phase!=='idle'){
      const step=Math.min(dt,this.duration-this.time);
      const old=this.time/this.duration;
      this.time+=step;
      this.poseTime=this.time/this.duration;
      dt-=step;
      if(this.phase==='air'){
        this.height=4*this.apex*this.poseTime*(1-this.poseTime);
        this.distance+=(this.poseTime-old)*this.range;
      }
      if(this.time>=this.duration-1e-8){
        if(this.phase==='load'){
          this.phase='air';this.duration=this.flightTime;
        }else if(this.phase==='air'){
          this.phase='land';this.duration=this.strong?.21:.136;this.height=0;
        }else this.phase='idle';
        this.time=0;this.poseTime=0;
      }
    }
  }
}

const rest={
  lift:0,pitch:0,knee:[.715,.348,-.146],heel:[.82,.119,-.57],hand:[.50,.126,.83],footAngle:0,handAngle:0,
};
const frame=(lift,pitch,knee,heel,hand,footAngle,handAngle)=>({lift,pitch,knee,heel,hand,footAngle,handAngle});
const preload=frame(-.136,.09,[.77,.25,.02],[.82,.119,-.57],[.54,.126,.90],.02,.04);
const extension=frame(.153,-.26,[.47,.38,-.88],[.56,.12,-1.39],[.49,.47,1.09],-.49,-.40);
const long=frame(.122,-.24,[.46,.40,-.93],[.57,.13,-1.48],[.48,.46,1.09],-.62,-.52);
const tuck=frame(.02,-.025,[.68,.46,.03],[.66,.47,-.37],[.54,.36,.91],.59,.48);
const reach=frame(.025,.19,[.66,.38,-.19],[.77,.29,-.74],[.52,.07,1.10],-.29,-.17);
const touch=frame(.025,.18,[.71,.31,-.17],[.78,.15,-.74],[.58,.126,1.07],-.07,.03);
const compressed=frame(-.135,.19,[.79,.25,-.04],[.82,.119,-.62],[.58,.126,1.02],.04,.10);
const tracks={
  load:[[0,rest],[.70,preload],[1,extension]],
  air:[[0,extension],[.13,long],[.49,tuck],[.81,reach],[1,touch]],
  land:[[0,touch],[.32,compressed],[1,rest]],
};
const vec=(p,s=1)=>new T.Vector3(p[0]*s,p[1],p[2]);
function poseAt(cycle) {
  if(cycle.phase==='idle')return rest;
  const keys=tracks[cycle.phase],t=cycle.poseTime;
  const index=Math.max(0,keys.findIndex(([time])=>time>=t)-1);
  const [a,A]=keys[index],[b,B]=keys[index+1];
  const weight=ease(clamp((t-a)/(b-a)));
  const intensity=cycle.strong?1:.76;
  return Object.fromEntries(Object.keys(rest).map(key=>[key,Array.isArray(rest[key])?
    rest[key].map((v,i)=>mix(v,mix(A[key][i],B[key][i],weight),intensity)):
    mix(rest[key],mix(A[key],B[key],weight),intensity)]));
}

export function buildFrogPlayer(model) {
  const frog=buildTreeFrog({model,gameplay:true});
  const torso=frog.getObjectByName('Kop en rug');
  const upper=new T.Group();
  frog.add(upper);
  const eyes=['Oog links','Oog rechts'].map(name=>frog.getObjectByName(name));
  upper.add(torso,...eyes);
  const upperPivot=new T.Vector3(0,.54,0);
  const up=new T.Vector3(0,1,0), xAxis=new T.Vector3(1,0,0);
  const joints=[];
  const baseFrog=new T.Box3().setFromObject(frog);
  const groundOffset=-baseFrog.min.y;
  frog.scale.setScalar(FROG_SCALE);frog.position.y=groundOffset*FROG_SCALE;

  // Map each original mesh onto a joint span, preserving the original contour and vertex colors.
  function segment(mesh,a,b){
    const from=vec(a),to=vec(b),axis=to.clone().sub(from),len=axis.length();
    const align=new T.Quaternion().setFromUnitVectors(up,axis.normalize());
    mesh.geometry.translate(-from.x,-from.y,-from.z).applyQuaternion(align.invert());
    const direction=new T.Vector3();
    return (start,end)=>{
      direction.subVectors(end,start);
      mesh.position.copy(start);
      mesh.scale.y=direction.length()/len;
      mesh.quaternion.setFromUnitVectors(up,direction.normalize());
    };
  }
  function foot(parent,anchor) {
    const group=new T.Group();
    for(const name of ['Gespreide tenen','Hechtkussentjes']){
      const mesh=parent.getObjectByName(name);
      mesh.position.copy(anchor).negate();
      group.add(mesh);
    }
    parent.add(group);
    return group;
  }
  for(const [suffix,side] of [['links',-1],['rechts',1]]){
    const hind=frog.getObjectByName('Achterpoot '+suffix);
    const front=frog.getObjectByName('Voorpoot '+suffix);
    const legStart=[.29,.56,-.61],armStart=[.46,.56,.57];
    const mirrored=p=>[p[0]*side,p[1],p[2]];
    const thigh=segment(hind.getObjectByName('Gevouwen dij'),mirrored(legStart),mirrored(rest.knee));
    const shin=segment(hind.getObjectByName('Teruggevouwen onderbeen'),mirrored(rest.knee),mirrored(rest.heel));
    const fore=segment(front.getObjectByName('Onderarm'),mirrored(armStart),mirrored(rest.hand));
    const knee=hind.getObjectByName('Afgeronde knie');
    knee.geometry.translate(...vec(rest.knee,side).negate().toArray());
    const backFoot=foot(hind,vec(rest.heel,side)),frontFoot=foot(front,vec(rest.hand,side));
    const hip=new T.Vector3(),shoulder=new T.Vector3();
    const kneeAt=new T.Vector3(),heelAt=new T.Vector3(),handAt=new T.Vector3();
    joints.push(p=>{
      hip.copy(vec(legStart,side)).applyMatrix4(upper.matrix);
      shoulder.copy(vec(armStart,side)).applyMatrix4(upper.matrix);
      kneeAt.copy(vec(p.knee,side));heelAt.copy(vec(p.heel,side));handAt.copy(vec(p.hand,side));
      thigh(hip,kneeAt);shin(kneeAt,heelAt);fore(shoulder,handAt);
      knee.position.copy(kneeAt);
      backFoot.position.copy(heelAt);backFoot.rotation.x=p.footAngle;
      frontFoot.position.copy(handAt);frontFoot.rotation.x=p.handAngle;
    });
  }
  const blinkParts=eyes.map(eye=>['Koperkleurige iris','Horizontale pupil','Donkere oogrand'].map(name=>{
    const mesh=eye.getObjectByName(name);
    return [mesh,mesh.scale.y];
  }));
  function pose(cycle,time) {
    const p=poseAt(cycle);
    const breath=cycle.phase==='idle'?Math.sin(time*3.1)*.018:0;
    upper.quaternion.setFromAxisAngle(xAxis,p.pitch);
    upper.position.copy(upperPivot).sub(upperPivot.clone().applyQuaternion(upper.quaternion));
    upper.position.y+=p.lift+breath;
    upper.updateMatrix();
    joints.forEach(update=>update(p));
    const blink=(time+1.6)%4.65;
    const squint=blink<.15?1-Math.sin(blink/.15*Math.PI)*.89:1;
    for(const eye of blinkParts) for(const [mesh,height] of eye) mesh.scale.y=height*squint;
  }
  pose(new HopCycle(),0);
  return {frog,pose};
}
