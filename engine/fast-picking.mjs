let implementation;
let starting;

function ready() {
  const source=globalThis.location?.origin
    ? 'https://cdn.jsdelivr.net/npm/three-mesh-bvh@0.9.5/build/index.module.js'
    : 'three-mesh-bvh';
  starting ??= import(source).then(module=>{implementation=module;}).catch(error=>{
    console.warn('Snelle meshselectie niet beschikbaar; gewone selectie blijft actief.',error);
  });
  return starting;
}

const attempted=new WeakSet();

export function prepareMeshPicking(root) {
  const candidates=[];
  root.traverse(object=>{
    const geometry=object.geometry;
    if(!object.isMesh || object.isInstancedMesh || object.isSkinnedMesh || !geometry ||
        geometry.morphAttributes.position?.length || geometry.userData.editFaces) return;
    if((geometry.index?.count ?? geometry.attributes.position.count)/3>=2048) candidates.push(object);
  });
  if(!candidates.length)return;
  if(!implementation){void ready();return;}
  for(const object of candidates){
    const geometry=object.geometry;
    if(!geometry.boundsTree && !attempted.has(geometry)){
      attempted.add(geometry);
      try {
        geometry.boundsTree=new implementation.MeshBVH(geometry,{indirect:true});
        geometry.addEventListener('dispose',()=>{geometry.boundsTree=null;});
      } catch(error) {console.warn('BVH overgeslagen voor deze mesh.',error);}
    }
    if(geometry.boundsTree)object.raycast=implementation.acceleratedRaycast;
  }
}

export const loadFastPicking=ready;
