import * as T from 'three';
import {buildCrossedArmsCharacter} from './crossed-arms-character.mjs?v=pose3';
import {buildHyperGT} from './hyper-gt.mjs?v=park1';
import {buildOak} from './oak.mjs?v=park2';
import {buildHeritageLantern} from './heritage-lantern.mjs';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const SCALE = .045;
const point = (x, z, y = 0) => new T.Vector3((x - 768) * SCALE, y, (z - 543) * SCALE);
const ramp = (a, b, t) => a + (b - a) * t;
const tau = Math.PI * 2;
const palette = {
  paving: 0xcbbba1, curb: 0xe2d6c1, soil: 0x50442d, asphalt: 0x50545c,
  grass: 0x799a35, court: 0x3e7668, terracotta: 0xaf655b, chalk: 0xeee9d9,
  water: 0x1b8193, shallows: 0x4ca49a, sand: 0xd8a261, wood: 0x825131,
  iron: 0x323d38, rock: 0xa39a88, white: 0xe9e6d9, glass: 0x5c8791,
};

function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function curve(points, closed = false, divisions = 120) {
  return new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, 0, z)), closed)
    .getPoints(divisions).map(p => [p.x, p.z]);
}

function ellipse(x, z, rx, rz, segments = 96) {
  return Array.from({length: segments + 1}, (_, i) => {
    const a = i / segments * tau;
    return [x + Math.cos(a) * rx, z + Math.sin(a) * rz];
  });
}

function inside(x, z, polygon) {
  let yes = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ax, az] = polygon[i], [bx, bz] = polygon[j];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) yes = !yes;
  }
  return yes;
}

function distanceTo(x, z, line) {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i];
    const dx = bx - ax, dz = bz - az;
    const t = T.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    best = Math.min(best, (x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2);
  }
  return Math.sqrt(best);
}

export function buildCityPark({model, exportGeometry = false}) {
  let rand = random(350251);
  const vary = (a, b) => ramp(a, b, rand());
  const pick = items => items[Math.floor(rand() * items.length)];
  const materials = new Map();
  const boxGeo = new T.BoxGeometry(1, 1, 1);
  const rockGeo = new T.IcosahedronGeometry(1, 1);
  const leafGeo = new T.IcosahedronGeometry(1, 1);
  const smallLeafGeo = new T.IcosahedronGeometry(1, 0);
  const roundGeo = new T.CylinderGeometry(1, 1, 1, 12);
  const branchGeo = new T.CylinderGeometry(.65, 1, 1, 7);
  const textures = new Map(), props = [];
  const paint = {
    wood: [.87, .14], leaf: [.77, .23], stone: [.91, .11],
    gravel: [.97, .15], grass: [.92, .16], sand: [.93, .12],
    asphalt: [.94, .08], metal: [.88, .07], water: [.31, .12], clean: [.88, 0],
  };
  function texture(style) {
    if(style==='clean')return null;
    if(textures.has(style))return textures.get(style);
    const size=128, pixels=new Uint8Array(size*size*4);
    const noise=(x,y)=>{const a=Math.sin(x*12.9898+y*78.233)*43758.5453;return a-Math.floor(a);};
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const u=x/size,v=y/size, grain=noise(x,y)-.5;
      const streak=Math.sin(tau*(u*12+.14*Math.sin(tau*(v*2+u))));
      const veins=Math.sin(tau*(u*4+v*7+.18*Math.cos(tau*v*4)));
      let tone=.89;
      if(style==='wood')tone=.86+.102*streak+.04*Math.sin(tau*(u*29+v*.08))+.07*grain;
      if(style==='leaf'){
        const rows=v*11, row=Math.floor(rows), column=u*10+row*.43;
        const cx=column-Math.floor(column)-.5,cy=rows-row-.5;
        const l=Math.hypot(cx*.86+cy*.26,cy*1.41), edge=Math.exp(-((l-.36)**2)*1400);
        tone=.89+.09*Math.sin(row*1.8+Math.floor(column)*2.1)-.23*edge+.08*veins+.13*grain;
      }
      if(style==='water')tone=.86+.09*Math.sin(tau*(v*7+u*2+.22*Math.sin(tau*u*4)))+.045*veins;
      if(style==='stone')tone=.88+.085*Math.sin(tau*(u*3+v*2))*Math.cos(tau*v*4)+.065*veins+.16*grain;
      if(style==='grass')tone=.89+.095*streak+.09*grain+.05*veins;
      if(style==='gravel'||style==='asphalt'||style==='sand')tone=.91+grain*(style==='asphalt'?.20:.27)+.05*veins;
      if(style==='metal')tone=.93+.04*veins+.045*grain;
      const index=(y*size+x)*4;
      pixels[index]=pixels[index+1]=pixels[index+2]=Math.round(255*THREEClamp(tone));
      pixels[index+3]=255;
    }
    const map=new T.DataTexture(pixels,size,size);
    map.name=style;map.colorSpace=T.SRGBColorSpace;
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;
    map.needsUpdate=true;textures.set(style,map);
    return map;
  }
  function THREEClamp(value){return Math.max(0,Math.min(1,value))}
  function surfaceStyle(parent,name,color,geo){
    const role=parent.userData.role;
    if(name==='Wateroppervlak'||name?.includes('Ondiep water'))return 'water';
    if(name==='Asfalt')return 'asphalt';
    if(name==='Zandbodem')return 'sand';
    if(name?.includes('gazon')||name?.includes('Gazon')||name==='Grond onder het park')return 'grass';
    if(role==='vegetation'&&(geo===leafGeo||geo===smallLeafGeo))return 'leaf';
    if(color===palette.wood||color===0xaa724c)return 'wood';
    if(color===palette.iron||color===0x9cb8c7)return 'metal';
    if(role==='playground'&&geo===boxGeo)return 'sand';
    if(role==='walkable'||role==='sports')return 'gravel';
    return 'stone';
  }
  function mappedMaterial(style,color,vertexColors=false,side=T.FrontSide){
    const [roughness,bumpScale]=paint[style],map=texture(style);
    return new T.MeshStandardMaterial({color,map,bumpMap:style==='water'?null:map,
      bumpScale,roughness,metalness:style==='metal'?.30:style==='water'?.11:0,vertexColors,side});
  }
  function surfaceUV(geo) {
    const p=geo.attributes.position,uv=[];
    for(let i=0;i<p.count;i++)uv.push(p.getX(i)*1.25,p.getZ(i)*1.25);
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  }
  function boxCollider(pos,sx,sz,yaw) {
    const c=Math.cos(yaw),s=Math.sin(yaw);
    props.push({x:pos.x,z:pos.z,w:sx/2,d:sz/2,c,s});
  }
  const batches = new Map();
  const stamp = new T.Object3D();
  const swatch = new T.Color();
  const up = new T.Vector3(0, 1, 0);

  function group(name, role) {
    const g = new T.Group();
    g.name = name;
    g.userData.role = role;
    model.add(g);
    return g;
  }
  function material(color,style='stone',vertexColors=false,side=T.DoubleSide) {
    const key=[color,style,vertexColors,side].join(':');
    if(!materials.has(key))materials.set(key,mappedMaterial(style,color,vertexColors,side));
    return materials.get(key);
  }
  function mesh(parent, name, geometry, mat) {
    const object = new T.Mesh(geometry, mat);
    object.name = name;
    object.receiveShadow = true;
    parent.add(object);
    return object;
  }
  function instance(parent, geo, pos, sx, sy, sz, color, rotation = 0, quaternion = null, casts = true) {
    stamp.position.copy(pos);
    stamp.scale.set(sx, sy, sz);
    if (quaternion) stamp.quaternion.copy(quaternion);
    else stamp.rotation.set(0, rotation, 0);
    stamp.updateMatrix();
    const style=surfaceStyle(parent,null,color,geo);
    const key = [parent.id,geo.id,casts,style].join(':');
    if (!batches.has(key)) batches.set(key, {parent, geo, casts, style, items: []});
    const role=parent.userData.role;
    if(casts&&(role==='props'||role==='playground')){
      if(geo===boxGeo&&pos.y-sy*.5<1.6)boxCollider(pos,sx,sz,rotation);
      if(geo===roundGeo&&pos.y-sy*.5<1.6)props.push({x:pos.x,z:pos.z,r:sx});
      if(geo===branchGeo&&sx>=.035){
        const axis=new T.Vector3(0,sy/2,0).applyQuaternion(stamp.quaternion);
        if(pos.y-Math.abs(axis.y)-sx<1.6)props.push({x:pos.x,z:pos.z,dx:axis.x,dz:axis.z,r:sx});
      }
    }
    if(role==='vegetation'&&casts&&(geo===leafGeo||geo===smallLeafGeo)&&sx>.43)
      props.push({x:pos.x,z:pos.z,r:sx*.65});
    batches.get(key).items.push([stamp.matrix.clone(), color]);
  }
  function box(parent, x, z, y, w, h, d, color, angle = 0, casts = true) {
    instance(parent, boxGeo, point(x, z, y), w, h, d, color, angle, null, casts);
  }
  function ball(parent, x, z, y, w, h, d, color, casts = true, angle = rand() * tau) {
    instance(parent, w < .50 ? smallLeafGeo : leafGeo, point(x, z, y), w, h, d, color, angle, null, casts);
  }
  function pole(parent, a, b, diameter, color, casts = true) {
    const axis = b.clone().sub(a);
    if (axis.lengthSq() < 1e-8) return;
    const q = new T.Quaternion().setFromUnitVectors(up, axis.clone().normalize());
    instance(parent, branchGeo, a.clone().lerp(b, .5), diameter * .5, axis.length(), diameter * .5, color, 0, q, casts);
  }
  function disk(parent, x, z, y, radius, height, color, casts = true) {
    instance(parent, roundGeo, point(x, z, y), radius, height, radius, color, 0, null, casts);
  }
  function polygon(parent, name, outline, y, color) {
    const shape = new T.Shape(outline.map(([x, z]) => new T.Vector2((x - 768) * SCALE, (543 - z) * SCALE)));
    const geo = new T.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, y, 0);
    surfaceUV(geo);
    return mesh(parent, name, geo, material(color,surfaceStyle(parent,name,color,geo)));
  }
  function strip(parent, name, line, width, y, color) {
    const v = [], ix = [];
    for (let i = 0; i < line.length; i++) {
      const [x, z] = line[i];
      const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const t = width / (2 * Math.hypot(dx, dz) || 1);
      for (const sign of [-1, 1]) v.push(...point(x + sign * dz * t, z - sign * dx * t, y));
      if (i) {
        const k = 2 * i;
        ix.push(k - 2, k, k - 1, k - 1, k, k + 1);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(v, 3));
    geo.setIndex(ix);
    geo.computeVertexNormals();
    surfaceUV(geo);
    return mesh(parent, name, geo, material(color,surfaceStyle(parent,name,color,geo)));
  }

  const city = group('Straten, stoepen en parkgrens', 'street');
  const paths = group('Wandelpaden en ingangen', 'walkable');
  const lawn = group('Centraal gazon', 'walkable');
  const pavilion = group('Paviljoen met terras', 'structure');
  const court = group('Basketbalveld', 'sports');
  const play = group('Speeltuin', 'playground');
  const pond = group('Vijver met oevers', 'water');
  const plants = group('Bomen, struiken en bloemen', 'vegetation');
  const furniture = group('Banken en tafels', 'props');
  const lanterns = group('Rode lantaarnpalen', 'lighting');
  model.userData.referenceMap = {
    units: 'meters',
    north: '-Z',
    entrances: {
      north: point(730, 132, .18).toArray(),
      south: point(601, 954, .18).toArray(),
    },
  };
  const rect = (x0, z0, x1, z1) => [[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
  const perimeter = curve([[142,105],[395,103],[725,104],[1030,104],[1377,101],[1440,157],[1458,469],[1461,871],[1423,940],[1145,965],[795,971],[478,970],[131,946],[76,906],[77,670],[89,368],[94,183]], true, 180);
  polygon(city, 'Asfalt', rect(-32,-32,1568,1168), -.12, palette.asphalt);
  for (const [name, bounds] of [
    ['Noordelijke stoep',rect(-18,43,1554,70)], ['Zuidelijke stoep',rect(-18,1031,1554,1064)],
    ['Westelijke stoep',rect(14,86,42,925)], ['Oostelijke stoep',rect(1512,93,1548,1000)],
  ]) polygon(city, name, bounds, .04, palette.curb);
  strip(city, 'Parkstoep rond de blok', perimeter, 34, .05, palette.curb);
  polygon(city, 'Grond onder het park', perimeter, .08, 0x65713e);

  const routes = [
    {name:'Hoofdas tussen ingangen', width:44, guides:[[730,44],[730,135],[763,218],[847,269],[862,347],[894,436],[895,548],[881,625],[811,650],[733,668],[653,738],[596,742],[591,861],[600,965],[597,1043]]},
    {name:'Paviljoen naar hoofdas', width:37, guides:[[302,253],[389,245],[470,267],[579,271],[655,249],[721,205],[730,135]]},
    {name:'Westelijke boog', width:39, guides:[[350,310],[393,333],[325,402],[234,455],[177,522],[190,569],[289,616],[407,614],[513,640],[573,719],[617,755]]},
    {name:'Wandelpad rond de oostelijke vijver', width:36, guides:[[846,269],[933,217],[1008,177],[1095,183],[1180,229],[1243,306],[1346,380],[1400,444],[1413,547],[1371,653],[1300,741],[1206,786],[1086,795],[1031,784],[995,731],[925,695],[881,630]]},
    {name:'Zuidelijke verbinding bij sportveld', width:28, guides:[[160,640],[166,854],[269,865],[410,863],[491,875],[570,914],[608,905],[711,898],[817,904],[925,893],[997,861],[1030,784]]},
  ].map(p => ({...p, line:curve(p.guides,false,115)}));
  routes.forEach((route,index) => {
    const layer=index*.00055;
    strip(paths, route.name + ' · rand', route.line, route.width + 3, .128+layer, palette.curb);
    strip(paths, route.name, route.line, route.width, .137+layer, palette.paving);
  });

  const grass = ellipse(597,460,219,171);
  polygon(lawn, 'Speelgazon', grass, .149, palette.grass);
  strip(lawn, 'Lichte gazonrand', grass, 2.8, .157, palette.curb);
  const grassPatchColors = [0x82a43a,0x779935,0x719233,0x85a641];
  const grassPieces = [];
  for (let i=0;i<185;i++) {
    const x=vary(390,808), z=vary(298,620);
    if (distanceTo(x,z,grass)>10 && inside(x,z,grass)) {
      const patch=ellipse(x,z,vary(3,10),vary(2,7),7);
      const piece=polygon(lawn,'Grasvariatie',patch,.151+i*.000005,pick(grassPatchColors));
      lawn.remove(piece);
      applyColor(piece.geometry,piece.material.color);
      grassPieces.push(piece.geometry);
    }
  }

  const grassDetail=mergeGeometries(grassPieces);
  const shadedDetail=material(0xffffff,'grass',true);
  mesh(lawn,'Grasvariatie',grassDetail,shadedDetail);
  grassPieces.forEach(geo=>geo.dispose());
  function applyColor(geo, color) {
    const values=new Float32Array(geo.attributes.position.count*3);
    for(let i=0;i<values.length;i+=3) color.toArray(values,i);
    geo.setAttribute('color',new T.BufferAttribute(values,3));
  }

  const pondOutline = curve([[1010,217],[1082,222],[1135,251],[1168,303],[1177,347],[1228,384],[1295,397],[1360,455],[1377,524],[1360,598],[1317,676],[1267,718],[1188,744],[1128,730],[1086,695],[1066,643],[1082,580],[1103,541],[1082,512],[1027,486],[984,457],[951,408],[927,350],[921,293],[952,250]], true, 152);
  const sand = curve([[692,754],[741,719],[820,728],[906,720],[968,732],[1006,772],[1010,828],[968,866],[896,888],[814,876],[749,881],[697,853],[678,808]], true, 100);
  const terrace = curve([[250,181],[361,168],[404,190],[427,249],[420,299],[386,329],[297,331],[245,316],[221,268],[220,221]], true, 75);
  const sports = rect(176,648,468,842);
  const wet = (x,z) => inside(x,z,pondOutline);
  const onPath = (x,z,padding=0) => routes.some(r => distanceTo(x,z,r.line) < r.width*.5+padding);
  const protectedArea = (x,z) => inside(x,z,grass) || inside(x,z,sports) || inside(x,z,sand) || inside(x,z,terrace) || wet(x,z);
  for (let z=43;z<1045;z+=8.2) {
    for(let x=149+(Math.round(z/8.2)%2)*4;x<1422;x+=8.3) {
      if (!onPath(x,z,-5) || protectedArea(x,z)) continue;
      box(paths,x,z,.142,vary(.22,.34),.009,vary(.22,.34),pick([0xd6c6ab,0xc0ad94,0xcebea4,0xc6b59b]),vary(-.12,.12),false);
    }
  }

  polygon(pond,'Oeverrand',pondOutline,.15,0x677c50);
  const inset = pondOutline.map(([x,z]) => [1140+(x-1140)*.977,475+(z-475)*.981]);
  polygon(pond,'Ondiep water langs de oever',inset,.157,palette.shallows);
  const deep = pondOutline.map(([x,z]) => [1140+(x-1140)*.91,475+(z-475)*.935]);
  const surface = polygon(pond,'Wateroppervlak',deep,.161,palette.water);
  const waterMap=surface.material.map.clone();
  waterMap.needsUpdate=true;
  surface.material.map=waterMap;
  for (let i=0;i<290;i++) {
    const x=vary(925,1375),z=vary(221,740);
    if (!wet(x,z) || distanceTo(x,z,pondOutline)<11) continue;
    box(pond,x,z,.165,vary(.095,.41),.004,vary(.009,.027),pick([0x61a7aa,0x3a99a7,0x298c9e]),vary(-.4,.4),false);
  }
  const padBeds = [[981,310],[997,414],[1089,474],[1142,689],[1252,669],[1306,597],[1338,505],[1018,238]];
  for (const [cx,cz] of padBeds) for(let i=0;i<43;i++) {
    const x=cx+vary(-50,50),z=cz+vary(-43,43);
    if(!wet(x,z) || distanceTo(x,z,pondOutline)<6) continue;
    const r=vary(.038,.145);
    disk(pond,x,z,.179,r,.016,pick([0x77964a,0x658842,0x959b52,0xa0a963]),false);
    if(rand()<.105) ball(pond,x,z,.212,.064,.045,.064,pick([0xf0b6d2,0xf5dfca]),false);
  }
  function stone(parent,x,z,y,r) {
    instance(parent,rockGeo,point(x,z,y),r,vary(.54,1.1)*r,vary(.73,1.15)*r,
      pick([0xa89b87,0x858d84,0xbbb09b,0x958779]),vary(0,tau));
  }
  for(let i=0;i<pondOutline.length-1;i++) {
    const [x,z]=pondOutline[i];
    if(rand()<.74) stone(pond,x,z,.19,vary(.085,.35));
    if(i%3===0) {
      for(let j=0;j<8;j++) {
        const sx=x+vary(-5,5),sz=z+vary(-5,5);
        pole(pond,point(sx,sz,.12),point(sx+vary(-4,4),sz+vary(-4,4),vary(.29,.82)),vary(.013,.029),
          pick([0x81924f,0x4c683c,0x9ca45f]),false);
      }
    }
  }
  for(const [x,z] of [[1164,465],[1108,491],[1143,519],[1232,478]]) {
    ball(pond,x,z,.219,.12,.064,.082,0xf0e9d8,false,0);
    ball(pond,x+2,z-1,.28,.044,.052,.044,0xf5eddf,false,0);
    ball(pond,x+3,z-1,.271,.028,.017,.024,0xc67c3c,false,0);
  }

  polygon(pavilion,'Geplaveid terras',terrace,.15,0xb7aa9a);
  for(let z=177;z<326;z+=7) for(let x=222;x<426;x+=7) {
    if(inside(x,z,terrace)&&distanceTo(x,z,terrace)>4) box(pavilion,x,z,.157,.29,.012,.29,pick([0xb4a798,0xbfae9c,0xc5b6a5]),0,false);
  }
  box(pavilion,325,226,.26,5.74,.22,4.08,0xa29983);
  box(pavilion,325,226,1.13,5.17,1.73,3.55,palette.wood);
  for(const side of [-1,1]) {
    for(let i=0;i<6;i++) box(pavilion,276+i*19,226+side*40,1.18,.69,1.17,.045,palette.glass);
    for(let i=0;i<4;i++) box(pavilion,325+side*58,196+i*20,1.18,.045,1.17,.71,palette.glass);
  }
  function roof(parent,cx,cz,w,d,eave,rise,color) {
    const v = [[cx-w,cz-d,eave],[cx+w,cz-d,eave],[cx+w,cz+d,eave],[cx-w,cz+d,eave],
      [cx-w*.32,cz,eave+rise],[cx+w*.32,cz,eave+rise]];
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(v.flatMap(p=>point(...p).toArray()),3));
    geo.setIndex([0,4,5,0,5,1,1,5,2,2,5,4,2,4,3,3,4,0]);
    const g=geo.toNonIndexed();
    geo.dispose();
    g.computeVertexNormals();
    const cap=mesh(parent,'Schilddak',g,material(color));
    cap.castShadow=true;
    for(let i=0;i<4;i++) pole(parent,point(...v[i]),point(...v[(i+1)%4]),.08,palette.white);
    for (const [a,b] of [[0,4],[1,5],[2,5],[3,4],[4,5]]) pole(parent,point(...v[a]),point(...v[b]),.039,palette.white);
  }
  roof(pavilion,325,226,66,45,2.06,1.01,0xe0e4e6);
  for(const [x,z] of [[263,291],[377,296],[238,251],[405,259],[403,210]]) {
    disk(furniture,x,z,1.32,.52,.085,0xe7dcbf);
    pole(furniture,point(x,z,.15),point(x,z,1.34),.05,palette.wood);
    disk(furniture,x,z,.52,.28,.09,palette.wood);
    for (const a of [0,2.1,4.2]) {
      const sx=x+Math.sin(a)*12,sz=z+Math.cos(a)*12;
      box(furniture,sx,sz,.34,.29,.08,.28,palette.wood,a);
      pole(furniture,point(sx,sz,.15),point(sx,sz,.35),.06,palette.iron);
    }
  }

  function marking(parent,line,width=.95,y=.187,color=palette.chalk) {
    return strip(parent,'Markering',line,width,y,color);
  }
  polygon(court,'Rode uitloopzone',rect(184,657,462,832),.165,palette.terracotta);
  polygon(court,'Groen speelvlak',rect(200,673,444,817),.171,palette.court);
  for (const side of [-1,1]) {
    const edge=322+side*122, inner=322+side*69;
    polygon(court,'Driesecondenzone',rect(Math.min(edge,inner),724,Math.max(edge,inner),769),.177,palette.terracotta);
    marking(court,[[inner,724],[inner,769]]);
    marking(court,Array.from({length:37},(_,i) => {
      const a=Math.PI*i/36;
      return [edge-side*Math.sin(a)*55,746+Math.cos(a)*59];
    }));
    const x=edge-side*12;
    pole(court,point(edge+side*5,746,.18),point(edge+side*5,746,2.28),.12,palette.iron);
    pole(court,point(edge+side*5,746,2.25),point(x,746,2.25),.09,palette.iron);
    box(court,x,746,2.28,.08,.46,.94,0xe9e9df);
    const hoop=mesh(court,'Basketbalring',new T.TorusGeometry(.24,.018,8,24),material(0xdd6332));
    hoop.rotation.x=-Math.PI*.5;hoop.position.copy(point(x-side*7,746,2.06));
    for(let i=0;i<10;i++) {
      const a=i/10*tau;
      const center=point(x-side*7,746,2.06);
      pole(court,center.clone().add(new T.Vector3(Math.cos(a)*.23,0,Math.sin(a)*.23)),
        center.clone().add(new T.Vector3(Math.cos(a+.48)*.14,-.27,Math.sin(a+.48)*.14)),.017,palette.chalk,false);
    }
  }
  polygon(court,'Middencirkel',ellipse(322,745,22,22,64),.177,palette.terracotta);
  marking(court,ellipse(322,745,22,22,64));
  marking(court,[[322,673],[322,817]]);
  marking(court,[[200,673],[444,673],[444,817],[200,817],[200,673]]);
  const courtFence = [
    [[174,649],[471,649]],[[174,649],[174,848]],[[471,649],[471,848]],
    [[174,848],[285,848]],[[337,848],[471,848]],
  ];
  for(const [[ax,az],[bx,bz]] of courtFence) {
    const len=Math.hypot(bx-ax,bz-az), n=Math.ceil(len/24);
    for(let j=0;j<=n;j++) {
      const f=j/n,x=ramp(ax,bx,f),z=ramp(az,bz,f);
      pole(court,point(x,z,.10),point(x,z,1.45),.073,palette.iron);
    }
    for(let j=1;j<=6;j++) pole(court,point(ax,az,j*.22),point(bx,bz,j*.22),.023,palette.iron,false);
    for(let j=0;j<=len/6;j++) {
      const f=j*6/len,x=ramp(ax,bx,f),z=ramp(az,bz,f);
      pole(court,point(x,z,.18),point(x,z,1.34),.015,palette.iron,false);
    }
  }

  polygon(play,'Zandbodem',sand,.145,palette.sand);
  strip(play,'Speeltuinrand',sand,5,.16,0xa8967f);
  for(let i=0;i<105;i++) {
    const x=vary(690,1000),z=vary(725,878);
    if(inside(x,z,sand)) box(play,x,z,.15,vary(.07,.22),.008,vary(.07,.2),pick([0xdcb075,0xd3a264,0xc99556]),0,false);
  }
  for(const x of [735,774]) for(const z of [737,774]) pole(play,point(x,z,.14),point(x,z,2.12),.15,palette.wood);
  box(play,754,754,1.05,1.8,.14,1.68,palette.wood);
  roof(play,754,754,25,24,2.04,.55,0xaa724c);
  for(let i=0;i<11;i++) box(play,754,776+i*5,.99-i*.081,1.04,.08,.24,palette.wood);
  for(const x of [740,768]) pole(play,point(x,775,1.03),point(x,830,.13),.12,palette.wood);
  const slideA=point(774,754,1.17),slideB=point(837,815,.20);
  const slide = mesh(play,'Glijbaan',new T.BoxGeometry(.78,.075,slideA.distanceTo(slideB)),material(0x9cb8c7,'metal'));
  slide.position.copy(slideA).lerp(slideB,.5);
  slide.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),slideB.clone().sub(slideA).normalize());
  slide.castShadow=true;
  const slideOffset=slideB.clone().sub(slideA);
  props.push({x:slide.position.x,z:slide.position.z,dx:slideOffset.x*.5,dz:slideOffset.z*.5,r:.385});
  for(const sign of [-1,1]) {
    const offset=new T.Vector3(.37*sign,.057,0).applyQuaternion(slide.quaternion);
    pole(play,slideA.clone().add(offset),slideB.clone().add(offset),.088,palette.iron);
  }
  for(const x of [887,974]) {
    for(const z of [759,793]) pole(play,point(x,z,.14),point(x,775,2.17),.12,palette.wood);
  }
  pole(play,point(882,775,2.17),point(979,775,2.17),.14,palette.wood);
  for(const x of [914,947]) {
    for(const offset of [-8,8]) pole(play,point(x+offset,775,2.12),point(x+offset,775,.58),.024,palette.iron);
    box(play,x,775,.57,.84,.075,.28,palette.iron);
  }
  for(const [x,z] of [[866,845],[892,854],[910,835]]) {
    disk(play,x,z,.26,.27,.25,0x888a7c);disk(play,x,z,.394,.22,.038,0xcac0a6);
  }
  const balance=curve([[931,860],[954,852],[977,837],[989,819]],false,20);
  for(let i=1;i<balance.length;i++) pole(play,point(...balance[i-1],.54),point(...balance[i],.54),.18,palette.wood);
  for(const i of [0,10,20]) pole(play,point(...balance[i],.15),point(...balance[i],.53),.14,palette.wood);

  const trees=[[151,174],[245,132],[324,136],[451,132],[530,190],[618,199],[660,132],[844,155],[929,130],[1059,136],[1180,130],[1301,150],[1394,151],[1379,234],[1424,361],[1420,744],[1370,871],[1256,893],[1152,886],[1060,925],[962,924],[829,925],[746,944],[520,818],[488,927],[423,919],[302,897],[188,903],[111,876],[120,733],[125,690],[129,475],[149,399],[225,352],[303,476],[253,540],[369,544],[448,321],[664,666],[773,580],[827,510],[783,318],[985,616],[1074,740]];
  const treeColors=[0x47702e,0x567b32,0x678e39,0x7d983f,0x92a553,0xaab78c,0x985e76];
  const oaks = group('Zomereiken', 'trees');
  const templateTree = new T.Group();
  buildOak({model:templateTree, park:true});
  templateTree.updateMatrixWorld(true);
  const woodParts = [];
  const leafParts = new Map();
  templateTree.traverse(object => {
    if (!object.isMesh) return;
    if (object.isInstancedMesh) {
      if (!leafParts.has(object.material)) leafParts.set(object.material, []);
      const pieces = leafParts.get(object.material);
      for (let i=0;i<object.count;i++) {
        const local = new T.Matrix4();
        object.getMatrixAt(i,local);
        pieces.push({geo:object.geometry,matrix:local.premultiply(object.matrixWorld)});
      }
    } else {
      woodParts.push({
        geo:object.geometry.clone().applyMatrix4(object.matrixWorld),
        material:object.material,
      });
    }
  });
  const growth = random(15951);
  const transforms = [], trunks = [];
  function placeOak(x,z,size) {
    stamp.position.copy(point(x,z,.105));
    stamp.rotation.set(0,growth()*tau,0);
    const width=size*ramp(.78,1.04,growth());
    stamp.scale.set(width,size*ramp(.90,1.13,growth()),width);
    stamp.updateMatrix();
    transforms.push(stamp.matrix.clone());
    trunks.push([stamp.position.x,stamp.position.z,.72*width]);
  }
  trees.forEach(([x,z],i)=>placeOak(x,z,[7,12,32,41].includes(i)?ramp(.44,.55,growth()):ramp(.28,.44,growth())));
  for(const z of [45,1055]) for(let x=200;x<1440;x+=130) {
    if(Math.abs(x-730)>52&&Math.abs(x-597)>46) placeOak(x,z,ramp(.24,.34,growth()));
  }
  function oakBatch(name,geometry,mat) {
    const batch = new T.InstancedMesh(geometry,mat,transforms.length);
    batch.name = name;
    batch.castShadow = batch.receiveShadow = true;
    transforms.forEach((transform,index)=>batch.setMatrixAt(index,transform));
    batch.computeBoundingBox();
    batch.computeBoundingSphere();
    oaks.add(batch);
  }
  oakBatch('Stammen, wortels en takken',mergeGeometries(woodParts.map(part=>part.geo)),
    woodParts[0].material);
  for(const [mat,pieces] of leafParts) {
    const foliage=pieces.map(({geo,matrix})=>geo.clone().applyMatrix4(matrix));
    oakBatch('Gelobde eikenbladeren',mergeGeometries(foliage),mat);
    foliage.forEach(geo=>geo.dispose());
  }
  woodParts.forEach(part=>part.geo.dispose());
  const treeGeometries = new Set();
  templateTree.traverse(object=>{
    if(object.isMesh) treeGeometries.add(object.geometry);
  });
  treeGeometries.forEach(geo=>geo.dispose());
  // Resume the original planting sequence after replacing the tree generator.
  rand = random(3941269022);
  for(let i=0;i<3900;i++) {
    const x=vary(92,1448),z=vary(105,960);
    if (!inside(x,z,perimeter) || distanceTo(x,z,perimeter)<11 || protectedArea(x,z) || onPath(x,z,4)) continue;
    if (i>=2200 && distanceTo(x,z,perimeter)>70 && distanceTo(x,z,pondOutline)>31) continue;
    const r=vary(.14,.66);
    ball(plants,x,z,r*.56,r,r*.75,r*.90,pick(treeColors),r>.39);
    if(rand()<.35) {
      const color=pick([0xc27596,0xe19ba9,0xc9a452,0xe3cc7b,0xcec1ae,0xad8db0]);
      for(let j=0;j<5;j++) ball(plants,x+vary(-6,6),z+vary(-6,6),r*.78,.10,.08,.105,color,false);
    }
    if(rand()<.12) stone(plants,x+3,z,.14,r*.6);
  }
  for(const [x,z,rot] of [[334,368,-.55],[157,580,1.39],[355,599,0],[410,629,-.1],[860,550,1.2],[1102,177,-.42],[986,699,-.24],[1293,748,.45],[853,886,.08],[737,897,.1]]) {
    for(const offset of [-.12,0,.12]) {
      box(furniture,x-Math.sin(rot)*offset/SCALE,z-Math.cos(rot)*offset/SCALE,.44,1.18,.075,.119,palette.wood,rot);
    }
    const dx=Math.cos(rot), dz=-Math.sin(rot), backX=-dz*4,backZ=dx*4;
    for(const y of [.64,.74,.84]) box(furniture,x+backX,z+backZ,y,1.18,.085,.065,palette.wood,rot);
    for (const sign of [-1,1]) {
      pole(furniture,point(x+dx*sign*10,z+dz*sign*10,.15),point(x+dx*sign*10,z+dz*sign*10,.45),.073,palette.iron);
    }
  }
  const template = new T.Group();
  const lamp = buildHeritageLantern({model:template});
  const footX = template.getObjectByName('Gegoten voet').position.x;
  const lights = [];
  const lampAnchors = [[706,149],[752,149],[608,947],[572,947],[906,431],[1408,504],[621,754],[403,629],[205,589],[392,310]];
  const locations=[];
  for(const [x,z] of lampAnchors){
    let chosen=null,best=Infinity;
    for(let oz=-68;oz<=68;oz+=2)for(let ox=-68;ox<=68;ox+=2){
      const cost=ox*ox+oz*oz,px=x+ox,pz=z+oz;
      if(cost>=best||!inside(px,pz,perimeter)||distanceTo(px,pz,perimeter)<18)continue;
      if(protectedArea(px,pz)||onPath(px,pz,3)||!onPath(px,pz,19))continue;
      if(locations.some(([lx,lz])=>Math.hypot(px-lx,pz-lz)<25))continue;
      if(trees.some(([tx,tz])=>Math.hypot(px-tx,pz-tz)<15))continue;
      const world=point(px,pz);
      if(props.some(q=>Math.hypot(world.x-q.x,world.z-q.z)<(q.r??Math.max(q.w,q.d))+.17))continue;
      chosen=[px,pz];best=cost;
    }
    if(chosen)locations.push(chosen);
    else throw new Error('Geen vrije bermplek voor lantaarn '+x+','+z);
  }
  locations.forEach(([x,z],i) => {
    const post = new T.Group();
    post.name = 'Rode lantaarnpaal ' + (i + 1);
    post.position.copy(point(x,z,.14));
    let closest = Infinity;
    for (const route of routes) for (const [px,pz] of route.line) {
      const distance = (px - x)**2 + (pz - z)**2;
      if (distance < closest) {
        closest = distance;
        post.rotation.y = Math.atan2(pz - z, x - px);
      }
    }
    const copy = template.clone();
    copy.position.x = -footX * .68;
    copy.scale.setScalar(.68);
    lights.push(copy.getObjectByName('Warm licht'));
    post.add(copy);
    lanterns.add(post);
  });
  const setLanternsLit = lit => {
    lamp.setLit(lit);
    for (const light of lights) light.visible = lit;
  };
  setLanternsLit(false);
  const cars = group('Hyper GT sportwagens', 'vehicles');
  const sourceCar = new T.Group();
  buildHyperGT({model:sourceCar, showroom:false});
  sourceCar.updateMatrixWorld(true);
  const carTemplate = new T.Group();
  const carParts = new Map(), sourceGeometry = new Set();
  sourceCar.traverse(object => {
    if (!object.isMesh) return;
    sourceGeometry.add(object.geometry);
    const geo = object.geometry.clone().applyMatrix4(object.matrixWorld);
    const key = [object.material.id,Boolean(geo.index),Object.keys(geo.attributes).sort().join(',')].join(':');
    if (!carParts.has(key)) carParts.set(key,{material:object.material,pieces:[]});
    carParts.get(key).pieces.push(geo);
  });
  for (const {material:mat,pieces} of carParts.values()) {
    const section = new T.Mesh(mergeGeometries(pieces),mat);
    section.castShadow = section.receiveShadow = !mat.transparent;
    carTemplate.add(section);
    pieces.forEach(geo=>geo.dispose());
  }
  sourceGeometry.forEach(geo=>geo.dispose());
  const ground = new T.Box3().setFromObject(carTemplate).min.y;
  const carsOnStreet = [
    [73,337,0,0xe3e6e9], [62,532,0,0x45728d], [1058,23,Math.PI/2,0xb71124],
    [1470,382,0,0x255872], [1298,994,Math.PI/2,0x273440], [1480,1093,0,0xd4d8db],
  ];
  const carScale = .43;
  carsOnStreet.forEach(([x,z,rotation,color],index) => {
    const car = carTemplate.clone();
    car.name = 'Hyper GT ' + (index + 1);
    car.position.copy(point(x,z,-.12-ground*carScale));
    car.rotation.y = rotation;
    car.scale.setScalar(carScale);
    let paint;
    car.traverse(object => {
      if (object.material?.name !== 'Hyper GT lak') return;
      if (!paint) {
        paint = object.material.clone();
        paint.color.setHex(color);
      }
      object.material = paint;
    });
    cars.add(car);
  });
  const unusedPaint = new Set();
  carTemplate.traverse(object => {
    if(object.material?.name === 'Hyper GT lak') unusedPaint.add(object.material);
  });
  unusedPaint.forEach(mat=>mat.dispose());

  // Keep the outlines available for later use by a game controller.
  const visitors = group('Parkbezoekers', 'characters');
  const girl = buildCrossedArmsCharacter({model:visitors});
  girl.name = 'Boos meisje';
  const girlBounds = new T.Box3().setFromObject(girl,true);
  const girlScale = 1.53/(girlBounds.max.y-girlBounds.min.y);
  girl.scale.setScalar(girlScale);
  girl.rotation.y = Math.PI+.17;
  girl.position.copy(point(744,207,.146-girlBounds.min.y*girlScale));
  model.userData.referenceMap.characters = [[girl.position.x,girl.position.z,.23]];

  model.userData.referenceMap.walkable = routes.map(route=>({
    name:route.name,
    width:route.width*SCALE,
    centerline:route.line.filter((_,i)=>i%5===0).map(([x,z])=>point(x,z,.137).toArray()),
  }));
  model.userData.referenceMap.parkOutline = perimeter.map(([x,z])=>point(x,z).toArray());
  model.userData.referenceMap.trunks = trunks;
  model.userData.referenceMap.props = props;
  model.userData.referenceMap.lampPosts = locations.map(([x,z])=>[point(x,z).x,point(x,z).z,.095]);
  model.userData.referenceMap.barriers = courtFence.map(([[ax,az],[bx,bz]])=>[point(ax,az).x,point(ax,az).z,point(bx,bz).x,point(bx,bz).z]);
  model.userData.referenceMap.obstacles = [
    {name:'Vijver', role:'water', outline:pondOutline.map(([x,z])=>point(x,z,.15).toArray())},
    {name:'Paviljoen', role:'solid', outline:rect(267,185,383,267).map(([x,z])=>point(x,z,.15).toArray())},
  ];
  for(const {parent,geo,items,casts,style} of batches.values()) {
    if (exportGeometry) {
      // glTF instancing has no per-instance color in the Studio exporter.
      const pieces=items.map(([matrix,color])=>{
        const piece=geo.clone().applyMatrix4(matrix);
        applyColor(piece,swatch.setHex(color));
        return piece;
      });
      const merged=mergeGeometries(pieces);
      pieces.forEach(piece=>piece.dispose());
      const baked=mesh(parent,parent.name+' · details',merged,material(0xffffff,style,true,T.FrontSide));
      baked.castShadow=casts;
      continue;
    }
    const batch = new T.InstancedMesh(geo,material(0xffffff,style,false,T.FrontSide),items.length);
    batch.name = parent.name + ' · details';
    batch.castShadow=casts;
    batch.receiveShadow=true;
    items.forEach(([matrix,color],i)=>{
      batch.setMatrixAt(i,matrix);
      batch.setColorAt(i,swatch.setHex(color));
    });
    batch.computeBoundingSphere();
    parent.add(batch);
  }
  if (exportGeometry) {
    for(const geometry of [boxGeo,rockGeo,leafGeo,smallLeafGeo,roundGeo,branchGeo]) geometry.dispose();

  }
  const insects = [];
  if(!exportGeometry){
    const life=group('Vlinders', 'wildlife');
    const outline=new T.Shape();
    outline.moveTo(0,0);
    outline.bezierCurveTo(.019,.065,.083,.073,.072,.020);
    outline.bezierCurveTo(.064,-.017,.026,-.036,0,0);
    const geometry=new T.ShapeGeometry(outline,5);
    const wings=[0xffb450,0xe9a3b4,0xf1edc4].map(color=>new T.MeshStandardMaterial({color,side:T.DoubleSide,roughness:.72}));
    [[450,319],[781,675],[994,731]].forEach(([x,z],i)=>{
      const actor=new T.Group();
      const left=new T.Mesh(geometry,wings[i]),right=new T.Mesh(geometry,wings[i]);
      right.scale.x=-1;
      actor.add(left,right);life.add(actor);
      actor.position.copy(point(x,z,.63));
      insects.push({actor,left,right,home:actor.position.clone(),phase:i*2.7});
    });
  }
  return {
    setLanternsLit,
    updateAtmosphere(time){
      waterMap.offset.set((time*.027)%1,(time*.018)%1);
      for(const {actor,left,right,home,phase} of insects){
        const t=time*.78+phase, flutter=Math.sin(time*32+phase)*1.12;
        actor.position.set(home.x+Math.cos(t)*.66,home.y+Math.sin(t*2.2)*.17,home.z+Math.sin(t)*.44);
        actor.rotation.y=Math.atan2(-.66*Math.sin(t),.44*Math.cos(t));
        left.rotation.y=flutter;right.rotation.y=-flutter;
      }
    },
  };
}
