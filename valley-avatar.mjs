import * as T from 'three';

export function setupRig(scene) {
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

