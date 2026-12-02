import * as T from 'three';

export const WALK_RADIUS=.22;
export const MAX_STEP=.31;
const cell=.20, minX=-77, minZ=-54, columns=771, rows=541;
const bounds=new T.Box3(), inverse=new T.Matrix4(), local=new T.Vector3();

// Rasterize only supporting surfaces. Railings, roofs and decorative meshes are excluded.
export function makeWalkMap(model) {
  model.updateMatrixWorld(true);
  const height=new Float32Array(columns*rows).fill(-Infinity);
  const barriers=[];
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
      barriers.push({matrix:o.matrixWorld.clone().invert(),x:o.position.x,z:o.position.z,w:w/2,d:d/2});
    }
    if(!o.isMesh)return;
    const parent=o.parent.name;
    const ground=/Doorlopend reliëf|Aardeweg|Landweg|Dorpsweg|dorpssteeg|Rondweg|Verbindingspad|Droog pad/.test(o.name);
    const terrace=/terras|ruïneplatform/.test(parent)&&/^(copper|coal|stone|lightStone)$/.test(o.name);
    const bridge=/brug|toegangstrap|Geplaveid marktplein/.test(parent)&&o.name==='cobble';
    const boards=/Vlonder op palen|visserssteiger/.test(parent)&&/plank|timber/.test(o.name);
    const stoneSteps=/Stenen toegangstrap/.test(parent)&&/stone|lightStone/.test(o.name);
    if(ground||terrace||bridge||boards||stoneSteps)raster(o);
    if(o.userData.walkBlock) {
      bounds.setFromObject(o);
      const p=bounds.getCenter(new T.Vector3());
      barriers.push({matrix:inverse.makeTranslation(-p.x,0,-p.z).clone(),x:p.x,z:p.z,
        w:(bounds.max.x-bounds.min.x)/2,d:(bounds.max.z-bounds.min.z)/2});
    }
  });
  const blocked=(x,z,radius)=>{
    for(const o of barriers) {
      const span=o.w+o.d+radius;
      if(Math.abs(x-o.x)>span||Math.abs(z-o.z)>span)continue;
      local.set(x,0,z).applyMatrix4(o.matrix);
      if(Math.hypot(Math.max(0,Math.abs(local.x)-o.w),Math.max(0,Math.abs(local.z)-o.d))<radius)return true;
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
