export const damp = (from,to,rate,dt) => to+(from-to)*Math.exp(-rate*dt);
export const angleDelta = (from,to) => Math.atan2(Math.sin(to-from),Math.cos(to-from));

function segmentDistance(x,z,ax,az,bx,bz) {
  const dx=bx-ax,dz=bz-az;
  const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(x-ax-dx*t,z-az-dz*t);
}

function contains(x,z,outline,radius) {
  let inside=false;
  for(let i=0,j=outline.length-1;i<outline.length;j=i++) {
    const [ax,,az]=outline[j], [bx,,bz]=outline[i];
    if(segmentDistance(x,z,ax,az,bx,bz)<radius) return true;
    if((az>z)!==(bz>z) && x<(bx-ax)*(z-az)/(bz-az)+ax) inside=!inside;
  }
  return inside;
}

export function canOccupy(map,x,z,radius, props=true) {
  if(x < -32.9+radius || x > 33.65-radius || z < -23.6+radius || z > 26.3-radius) return false;
  if(map.obstacles.some(o=>(props||o.role==='solid')&&contains(x,z,o.outline,radius))) return false;
  const clearance=props?0:.18;
  for(const disks of [map.trunks??[],map.lampPosts??[],map.characters??[]]) {
    if(disks.some(([cx,cz,r])=>Math.hypot(x-cx,z-cz)<r+radius+clearance)) return false;
  }
  if(props && (map.props??[]).some(q=>{
    const dx=x-q.x,dz=z-q.z;
    if(q.w!==undefined){
      if(Math.abs(dx)>q.w+q.d+radius||Math.abs(dz)>q.w+q.d+radius)return false;
      const lx=dx*q.c-dz*q.s,lz=dx*q.s+dz*q.c;
      return Math.hypot(Math.max(0,Math.abs(lx)-q.w),Math.max(0,Math.abs(lz)-q.d))<radius;
    }
    const r=q.r+radius;
    if(q.dx===undefined)return Math.abs(dx)<r&&Math.abs(dz)<r&&dx*dx+dz*dz<r*r;
    if(Math.abs(dx)>Math.abs(q.dx)+r||Math.abs(dz)>Math.abs(q.dz)+r)return false;
    return segmentDistance(dx,dz,-q.dx,-q.dz,q.dx,q.dz)<r;
  }))return false;
  return !props || !(map.barriers??[]).some(([ax,az,bx,bz])=>segmentDistance(x,z,ax,az,bx,bz)<radius+.045);
}

export function slideMove(map,position,dx,dz,radius) {
  const x=position.x,z=position.z;
  if(canOccupy(map,x+dx,z+dz,radius)) {
    position.x+=dx;position.z+=dz;
  } else {
    if(canOccupy(map,x+dx,z,radius)) position.x+=dx;
    if(canOccupy(map,position.x,z+dz,radius)) position.z+=dz;
  }
}

export function groundHeight(map,x,z) {
  if(map.walkable.some(route=>{
    const line=route.centerline;
    for(let i=1;i<line.length;i++) {
      if(segmentDistance(x,z,line[i-1][0],line[i-1][2],line[i][0],line[i][2])<route.width*.5) return true;
    }
    return false;
  }))return .148;
  if(contains(x,z,map.parkOutline,0)) return .151;
  if(contains(x,z,map.parkOutline,.68)) return .055;
  return -.12;
}
