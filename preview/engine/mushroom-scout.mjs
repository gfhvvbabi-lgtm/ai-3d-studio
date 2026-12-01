import * as T from 'three';
import {MarchingCubes} from 'three/addons/objects/MarchingCubes.js';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';

const resolution = 76;
const centerY = 1.94;
const extent = 2.12;
const smooth = T.MathUtils.smoothstep;

function oval(x, y, z, width, height, depth) {
  return (Math.hypot(x/width, y/height, z/depth) - 1) * Math.min(width, height, depth);
}

function blend(a, b, radius) {
  const overlap = Math.max(radius-Math.abs(a-b),0)/radius;
  return Math.min(a,b) - .25*radius*overlap*overlap;
}

function silhouette(x, y, z) {
  const side = Math.abs(x);
  const brim = y - 2.92 - .15*z*z;
  const dome = oval(x,brim,z,1.37-.19*brim,.82,.96-.11*brim);
  const cheeks = oval(x,y-1.99,z-.23,.70,.54,.56);
  const chin = oval(x,y-1.79,z-.29,.54,.33,.46);
  const collar = oval(x,y-1.47,z-.10,.34,.30,.34);
  const belly = oval(x,y-.88,z,.61,.66,.46);
  const armX = side-.57, armY = y-1.12;
  const arm = oval(.87*armX+.49*armY,-.49*armX+.87*armY,z-.04,.153,.44,.17);
  const thumb = oval(side-.68,y-.86,z-.15,.088,.106,.10);
  const ankle = oval(side-.31,y-.34,z,.22,.33,.23);
  const boot = oval(side-.36,y-.205,z-.155-.2*(side-.36),.335,.197,.409);
  const head = blend(cheeks,chin,.15);
  const body = blend(blend(belly,collar,.16),blend(arm,thumb,.11),.14);
  const foot = blend(ankle,boot,.14);
  return blend(blend(dome,head,.085),blend(body,foot,.13),.089);
}

const palette = {
  plum:0x592c56, rim:0xc7836e, apricot:0xffaf69, skin:0xffbc92,
  cream:0xf1dfbc, teal:0x195d59, gold:0xffbf55, ink:0x241322,
  cheek:0xe98e7a, light:0xfff0db, leather:0x805034, sole:0x38252b,
};
for (const name of Object.keys(palette)) palette[name] = new T.Color(palette[name]);

function paint(color, x, y, z) {
  const side = Math.abs(x);
  if (y > 2.27 - .08*Math.max(0,side-.48) && (z < .45 || y > 2.38 || side > .62)) {
    const v = Math.asin(T.MathUtils.clamp((y-2.92-.15*z*z)/.82,-1,1));
    const u = Math.atan2(x/1.37,z/.96);
    color.copy(palette.plum).lerp(palette.rim,1-smooth(v,-1.34,-.88));
    for (const [longitude,latitude,radius] of [[0,.37,.31],[1.10,.19,.23],[-1.10,.19,.23],[2.28,.32,.22],[-2.28,.32,.22],[Math.PI,-.02,.18]]) {
      const du = Math.atan2(Math.sin(u-longitude),Math.cos(u-longitude));
      const dv = v-latitude;
      const shape = Math.hypot(du/(.86-.48*dv),dv/1.13);
      color.lerp(palette.apricot,1-smooth(shape,radius-.033,radius+.013));
    }
    return;
  }
  if (y > 1.48 || (side > .57 && y > .67 && y < 1.23)) {
    color.copy(palette.skin);
    if(z < .54 || y < 1.56) return;
    const cheek = Math.hypot((side-.43)/.23,(y-1.89)/.116);
    color.lerp(palette.cheek,.66*(1-smooth(cheek,.15,1)));
    const smile = Math.abs(y-1.743-.057*(x/.173)**2);
    color.lerp(palette.ink,(1-smooth(smile,.010,.025))*(1-smooth(side,.145,.186)));
    const eye = Math.hypot((side-.255)/.114,(y-2.01)/.164);
    color.lerp(palette.ink,1-smooth(eye,.87,1.08));
    const glint = Math.hypot(x-Math.sign(x)*.255+.025,y-2.07);
    color.lerp(palette.light,1-smooth(glint,.02,.045));
    return;
  }
  if (y < .415) {
    color.copy(palette.leather).lerp(palette.sole,1-smooth(y,.092,.13));
    const band = .029 + .025*smooth(y,.19,.32);
    if (y>.13 && z>.19) color.lerp(palette.teal,1-smooth(Math.abs(z-.225),band,band+.022));
    return;
  }
  const edge = .29-.16*smooth(y,.72,1.5);
  color.copy(palette.cream);
  const wrap = z < .07 ? 1 : smooth(side,edge-.024,edge+.016);
  color.lerp(palette.teal,wrap*smooth(y,.71,.76));
  if (z>.07 && y>.72) color.lerp(palette.gold,(1-smooth(Math.abs(side-edge),.014,.042))*smooth(y,.72,.78));
  if (z>.18) color.lerp(palette.gold,1-smooth(Math.abs(side-.31)+Math.abs(y-.62),.031,.066));
}

export function buildMushroomScout({model}) {
  const material = new T.MeshStandardMaterial({vertexColors:true, roughness:.66});
  const volume = new MarchingCubes(resolution,material,false,false,125000);
  const step = 2*extent/resolution;
  volume.isolation = .000377;
  let index = 0;
  for (let z=0;z<resolution;z++) {
    for(let y=0;y<resolution;y++) {
      for(let x=0;x<resolution;x++) {
        volume.field[index++] = -silhouette(x*step-extent,y*step-extent+centerY,z*step-extent);
      }
    }
  }
  volume.update();
  const surface = new T.BufferGeometry();
  surface.setAttribute('position',new T.BufferAttribute(volume.positionArray.slice(0,volume.count*3),3));
  volume.geometry.dispose();

  const geometry = mergeVertices(surface,1e-6);
  surface.dispose();
  geometry.scale(extent,extent,extent);
  geometry.translate(0,centerY,0);
  geometry.computeVertexNormals();
  const points = geometry.attributes.position;
  const colors = new Float32Array(points.count*3);
  const color = new T.Color();
  for(let i=0;i<points.count;i++) {
    paint(color,points.getX(i),points.getY(i),points.getZ(i));
    color.toArray(colors,3*i);
  }
  geometry.setAttribute('color',new T.BufferAttribute(colors,3));
  const mesh = new T.Mesh(geometry,material);
  mesh.name = 'Spoorzoeker · doorlopende mesh';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  model.add(mesh);
  return mesh;
}
