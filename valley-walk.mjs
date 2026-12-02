import * as T from 'three';

export const WALK_RADIUS=.22;
export const MAX_STEP=.31;
const cell=.20, minX=-77, minZ=-54, columns=771, rows=541;
const local=new T.Vector3();
const chunkSize=4;
const bucketKey=(x,z)=>Math.floor(x/chunkSize)+512*Math.floor(z/chunkSize);

// Rasterize only supporting surfaces. Railings, roofs and decorative meshes are excluded.
export function makeWalkMap(model) {
  model.updateMatrixWorld(true);
  const height=new Float32Array(columns*rows).fill(-Infinity);
  const barriers=new Map();
  function addBox(object,[x,y,z,w,h,d,yaw]) {
    const transform=new T.Matrix4().makeRotationY(yaw).setPosition(x,y,z).premultiply(object.matrixWorld);
    const center=new T.Vector3().setFromMatrixPosition(transform);
    const scale=transform.getMaxScaleOnAxis();
    const span=Math.hypot(w,d)*scale*.5+WALK_RADIUS;
    const collider={matrix:transform.invert(),w:w/2,d:d/2,scale,
      bottom:center.y-h*scale*.5,top:center.y+h*scale*.5};
    for(let i=Math.floor((center.x-span)/chunkSize);i<=Math.floor((center.x+span)/chunkSize);i++) {
      for(let j=Math.floor((center.z-span)/chunkSize);j<=Math.floor((center.z+span)/chunkSize);j++) {
        const key=i+512*j;
        if(!barriers.has(key))barriers.set(key,[]);
        barriers.get(key).push(collider);
      }
    }
  }
  const a=new T.Vector3(), b=new T.Vector3(), c=new T.Vector3();
  function raster(mesh) {
    const {index,attributes:{position}}=mesh.geometry;
    const count=index?.count??position.count;
    for(let i=0;i<count;i+=3) {
      a.fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(mesh.matrixWorld);
      b.fromBufferAttribute(position,index?index.getX(i+1):i+1).applyMatrix4(mesh.matrixWorld);
      c.fromBufferAttribute(position,index?index.getX(i+2):i+2).applyMatrix4(mesh.matrixWorld);
      const ux=b.x-a.x,uz=b.z-a.z,vx=c.x-a.x,vz=c.z-a.z;
      const det=ux*vz-uz*vx;
      if(det>=-1e-8)continue;
      const x0=Math.max(0,Math.ceil((Math.min(a.x,b.x,c.x)-minX)/cell-1e-5));
      const x1=Math.min(columns-1,Math.floor((Math.max(a.x,b.x,c.x)-minX)/cell+1e-5));
      const z0=Math.max(0,Math.ceil((Math.min(a.z,b.z,c.z)-minZ)/cell-1e-5));
      const z1=Math.min(rows-1,Math.floor((Math.max(a.z,b.z,c.z)-minZ)/cell+1e-5));
      for(let j=z0;j<=z1;j++)for(let k=x0;k<=x1;k++) {
        const dx=minX+k*cell-a.x,dz=minZ+j*cell-a.z;
        const u=(dx*vz-dz*vx)/det,v=(ux*dz-uz*dx)/det;
        if(u<-.00001||v<-.00001||u+v>1.00001)continue;
        const y=a.y+(b.y-a.y)*u+(c.y-a.y)*v;
        if(y>.09)height[j*columns+k]=Math.max(height[j*columns+k],y);
      }
    }
  }
  model.traverse(o=>{
    if(o.userData.walkFootprint) {
      const [w,d]=o.userData.walkFootprint;
      addBox(o,[0,1.35,0,w,2.7,d,0]);
    }
    o.userData.walkBoxes?.forEach(box=>addBox(o,box));
    if(!o.isMesh)return;
    const parent=o.parent.name;
    const ground=!o.name.startsWith('Keermuur')&&/Doorlopend reliëf|Aardeweg|Landweg|Dorpsweg|dorpssteeg|Rondweg|Verbindingspad|Droog pad/.test(o.name);
    const terrace=/terras|ruïneplatform/.test(parent)&&/^(copper|coal|stone|lightStone)$/.test(o.name);
    const bridge=/brug|toegangstrap|Geplaveid marktplein/.test(parent)&&o.name==='cobble' ||
      parent.startsWith('Doorlopende toegangstrap')&&o.name==='lightStone';
    const boards=/Vlonder op palen|visserssteiger/.test(parent)&&/plank|timber/.test(o.name);
    const stoneSteps=/Stenen toegangstrap/.test(parent)&&/stone|lightStone/.test(o.name);
    if(ground||terrace||bridge||boards||stoneSteps||o.userData.walkSurface)raster(o);
  });
  const blocked=(x,z,radius,feet=ground(x,z),bodyHeight=1.28)=>{
    for(const o of barriers.get(bucketKey(x,z))??[]) {
      if(o.bottom>=feet+bodyHeight||o.top<=feet+.19)continue;
      local.set(x,0,z).applyMatrix4(o.matrix);
      if(Math.hypot(Math.max(0,Math.abs(local.x)-o.w),Math.max(0,Math.abs(local.z)-o.d))*o.scale<radius)return true;
    }
    return false;
  };
  function ground(x,z) {
    const col=Math.round((x-minX)/cell),row=Math.round((z-minZ)/cell);
    return col>=0&&col<columns&&row>=0&&row<rows?height[row*columns+col]:-Infinity;
  }
  function canWalk(x,z,y) {
    if(blocked(x,z,WALK_RADIUS))return false;
    const next=ground(x,z);
    if(Math.abs(next-y)>MAX_STEP)return false;
    for(const [dx,dz] of [[.17,0],[-.17,0],[0,.17],[0,-.17]]) {
      if(ground(x+dx,z+dz)<next-.48)return false;
    }
    return true;
  }
  return {ground,canWalk,blocked};
}
