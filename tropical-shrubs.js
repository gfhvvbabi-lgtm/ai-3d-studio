import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

let templates,loading;
export function prepareValleyShrubs(){
  if(!loading)loading=new GLTFLoader()
    .loadAsync(new URL('./assets/vallei/struiken-hd.glb',import.meta.url).href)
    .then(({scene})=>{templates=scene.children.filter(node=>node.isMesh);})
    .catch(error=>{loading=null;throw error;});
  return loading;
}

export function addValleyShrubs(root,plants){
  if(!templates?.length||!plants.length)return;
  const group=new T.Group();
  group.name='HD-struiken · dorpshoven en oevers';
  group.userData.worldArea=true;
  root.add(group);
  const variants=templates.map(template=>{
    const geometry=template.geometry.clone();
    geometry.computeBoundingBox();
    const dimensions=geometry.boundingBox.getSize(new T.Vector3());
    return {geometry,dimensions};
  });
  const material=templates[0].material.clone();
  material.name='Poly Haven · Shrub 04';
  material.map=material.map.clone();
  material.normalMap=material.normalMap.clone();
  material.map.anisotropy=4;
  material.normalMap.anisotropy=4;
  material.normalScale.set(.55,.55);
  material.emissive.setHex(0x334623);
  material.emissiveIntensity=.24;
  const batches=new Map(), dummy=new T.Object3D(), tint=new T.Color();
  const tileSize=20;
  for(const [x,y,z,size,angle,tone] of plants){
    const tx=Math.floor(x/tileSize)*tileSize,tz=Math.floor(z/tileSize)*tileSize;
    for(let i=0;i<3;i++){
      const index=(Math.floor(tone*variants.length)+i)%variants.length;
      const key=[tx,tz,index].join(',');
      if(!batches.has(key))batches.set(key,{tx,tz,index,parts:[]});
      const {parts}=batches.get(key);
      const {dimensions}=variants[index];
      const spin=angle+i*2.399;
      const radius=i?size*.15:0;
      const height=size*(i?.33:.47);
      dummy.position.set(x-tx+Math.cos(spin)*radius,y-.055,z-tz+Math.sin(spin)*radius);
      dummy.rotation.set(0,spin,(i===1?.13:i===2?-.11:0));
      dummy.scale.set(size*.65/dimensions.x,height/dimensions.y,size*.59/dimensions.z);
      dummy.updateMatrix();
      tint.setHex(tone<.42?0xe3e9b5:tone<.78?0xb5cf92:0xc2dcad);
      parts.push([dummy.matrix.clone(),tint.clone()]);
    }
  }
  for(const {tx,tz,index,parts} of batches.values()){
    const mesh=new T.InstancedMesh(variants[index].geometry,material,parts.length);
    mesh.name='HD-struiktakken';
    mesh.position.set(tx,0,tz);
    parts.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color);});
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
}
