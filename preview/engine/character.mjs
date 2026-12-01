import * as T from 'three';

export const joints = Object.freeze({
  torso:[0,1.05,0], head:[0,1.53,0],
  armL:[-0.44,1.43,0], armR:[0.44,1.43,0],
  legL:[-0.2,0.87,0], legR:[0.2,0.87,0],
});

export function characterParts() {
  const part=(name,rigRole,shape,position,scale,color) =>
    ({name,rigRole,shape,position,scale,color,rotation:[0,0,0],
      roughness:0.38,metalness:0.2,...(shape==='box'?{bevel:0.14}:{})});
  return [
    part('Borstpantser','torso','box',[0,1.18,0],[0.65,0.57,0.32],'#376a91'),
    part('Heupstuk','torso','box',[0,0.91,0],[0.52,0.21,0.31],'#2a3c55'),
    part('Helm','head','sphere',[0,1.72,0],[0.46,0.45,0.43],'#23465c'),
    part('Vizier','head','box',[0,1.74,0.185],[0.38,0.15,0.09],'#73dbea'),
    ...[-1,1].flatMap(side=>{
      const suffix=side < 0 ? 'L' : 'R';
      return [
        part('Arm '+suffix,'arm'+suffix,'box',[side*0.44,1.17,0],[0.21,0.56,0.23],'#5288aa'),
        part('Handschoen '+suffix,'arm'+suffix,'sphere',[side*0.44,0.88,0],[0.18,0.2,0.2],'#2a3c55'),
        part('Been '+suffix,'leg'+suffix,'box',[side*0.2,0.49,0],[0.28,0.76,0.28],'#376a91'),
        part('Laars '+suffix,'leg'+suffix,'box',[side*0.2,0.11,0.095],[0.32,0.22,0.47],'#25374b'),
      ];
    }),
  ];
}

export function poseClip(model, pose, seconds) {
  const tracks=[];
  const rotation=new T.Quaternion(), axis=new T.Vector3(1,0,0);
  for(const role of Object.keys(joints)){
    const joint=model.getObjectByName('Rig_'+role);
    const degrees=pose[role] ?? 0;
    if(!joint || !degrees) continue;
    const target=rotation.setFromAxisAngle(axis,T.MathUtils.degToRad(degrees)).toArray();
    tracks.push(new T.QuaternionKeyframeTrack(joint.uuid+'.quaternion',
      [0,seconds/2,seconds],[0,0,0,1,...target,0,0,0,1]));
  }
  return new T.AnimationClip('Eigen beweging',seconds,tracks);
}

export function buildCharacter(model, designs, createModelMesh) {
  const anchors = {};
  for (const [role, pivot] of Object.entries(joints)) {
    const group = new T.Group();
    group.name = 'Rig_'+role;
    group.position.fromArray(pivot);
    (anchors.torso ?? model).add(group);
    if (anchors.torso) group.position.sub(anchors.torso.position);
    anchors[role]=group;
  }
  for(const object of designs){
    const role=Object.hasOwn(joints,object.rigRole)?object.rigRole:'torso';
    const mesh=createModelMesh({...object,wireframe:false});
    mesh.position.sub(new T.Vector3(...joints[role]));
    anchors[role].add(mesh);
  }
  const track=(role,axis,times,angles)=>{
    const rotation=new T.Quaternion(), vector=new T.Vector3(...axis);
    return new T.QuaternionKeyframeTrack(anchors[role].uuid+'.quaternion',times,
      angles.flatMap(angle=>rotation.setFromAxisAngle(vector,angle).toArray()));
  };
  const walk=(name,duration,stride)=>{
    const times=[0,0.25,0.5,0.75,1].map(t=>t*duration);
    return new T.AnimationClip(name,duration,[
      track('legL',[1,0,0],times,[0,stride,0,-stride,0]),
      track('legR',[1,0,0],times,[0,-stride,0,stride,0]),
      track('armL',[1,0,0],times,[0,-stride*0.7,0,stride*0.7,0]),
      track('armR',[1,0,0],times,[0,stride*0.7,0,-stride*0.7,0]),
    ]);
  };
  return [
    walk('Lopen',1.2,0.46),
    walk('Rennen',0.66,0.78),
    new T.AnimationClip('Zwaaien',2.4,[
      track('armR',[0,0,1],[0,0.4,0.8,1.2,1.6,2,2.4],[0,1.85,2.26,1.88,2.26,1.85,0]),
    ]),
  ];
}
