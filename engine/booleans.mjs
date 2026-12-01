import {BufferGeometry, Float32BufferAttribute, Vector3} from 'three';

let loading;
function engine() {
  const local = globalThis.location?.origin;
  const source = local ? 'https://cdn.jsdelivr.net/npm/manifold-3d@3.5.5/manifold.js' : 'manifold-3d';
  loading ??= import(source).then(async module => {
    const wasm = await module.default();
    wasm.setup();
    return wasm;
  }).catch(error => { loading = undefined; throw error; });
  return loading;
}

export function validBooleanMesh(data) {
  return Array.isArray(data?.positions) && data.positions.length >= 12 &&
    data.positions.length <= 9000 && data.positions.length % 3 === 0 &&
    data.positions.every(value => Number.isFinite(value) && Math.abs(value) <= 10000) &&
    Array.isArray(data.indices) && data.indices.length >= 12 && data.indices.length <= 18000 &&
    data.indices.length % 3 === 0 &&
    data.indices.every(index => Number.isInteger(index) && index >= 0 && index < data.positions.length / 3);
}

export function booleanGeometry(data) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(data.positions,3));
  geometry.setIndex(data.indices);
  geometry.computeVertexNormals();
  return geometry;
}

export async function booleanMesh(left, right, operation, suppliedEngine) {
  const {Mesh,Manifold} = suppliedEngine ?? await engine();
  left.updateMatrix();
  right.updateMatrix();
  const relative = left.matrix.clone().invert().multiply(right.matrix);
  function solid(mesh, transform) {
    const position = mesh.geometry.attributes.position;
    const points = [], remap = [], byPoint = new Map(), point = new Vector3();
    for(let i=0;i<position.count;i++){
      point.fromBufferAttribute(position,i);
      if(transform) point.applyMatrix4(transform);
      const key = point.toArray().map(value=>Math.round(value*1e6)).join(':');
      if(!byPoint.has(key)) {
        byPoint.set(key,points.length/3);
        points.push(...point.toArray());
      }
      remap.push(byPoint.get(key));
    }
    const source=mesh.geometry.index;
    const indices=[];
    for(let i=0;i<(source?.count ?? position.count);i+=3){
      const a=remap[source ? source.getX(i) : i];
      const b=remap[source ? source.getX(i+1) : i+1];
      const c=remap[source ? source.getX(i+2) : i+2];
      if(a!==b && a!==c && b!==c) indices.push(a,b,c);
    }
    return new Manifold(new Mesh({numProp:3,vertProperties:new Float32Array(points),triVerts:new Uint32Array(indices)}));
  }
  let a,b,result;
  try {
    a=solid(left);
    b=solid(right,relative);
    if(a.status() !== 'NoError' || b.status() !== 'NoError') throw new Error('Gebruik twee gesloten, geldige 3D-vormen.');
    if (operation === 'union') result=a.add(b);
    else if (operation === 'subtract') result=a.subtract(b);
    else if (operation === 'intersect') result=a.intersect(b);
    else throw new Error('Onbekende vormbewerking.');
    const mesh=result.getMesh();
    const data={positions:Array.from(mesh.vertProperties,value=>Math.round(value*1e6)/1e6),indices:[...mesh.triVerts]};
    if (!validBooleanMesh(data)) throw new Error('De uitkomst is leeg of te complex voor deze editor.');
    return data;
  } finally {
    result?.delete();
    b?.delete();
    a?.delete();
  }
}
