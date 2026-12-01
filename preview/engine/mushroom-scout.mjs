import * as T from 'three';

export function buildMushroomScout({model}) {
  const material = (color, roughness, extra = {}) => new T.MeshStandardMaterial({color, roughness, ...extra});
  const plum = material(0x592c56, .42);
  const apricot = material(0xffaf69, .44);
  const rim = material(0xce8464, .58);
  const skin = material(0xffbc92, .62);
  const cheek = material(0xee927d, .72);
  const ink = material(0x201420, .3);
  const highlight = material(0xfff0db, .35);
  const cream = material(0xf1dfbc, .81);
  const teal = material(0x195d59, .7, {side:T.DoubleSide});
  const gold = material(0xffbf55, .46, {metalness:.22});
  const leather = material(0x633825, .69);
  const sole = material(0x34202a, .8);
  const sphere = new T.SphereGeometry(1, 24, 18);

  function group(parent, name) {
    const part = new T.Group();
    part.name = name;
    parent.add(part);
    return part;
  }
  function mesh(parent, name, geometry, surface) {
    const object = new T.Mesh(geometry, surface);
    object.name = name;
    object.castShadow = true;
    object.receiveShadow = true;
    parent.add(object);
    return object;
  }
  function oval(parent, name, surface, center, size) {
    const object = mesh(parent, name, sphere, surface);
    object.position.set(...center);
    object.scale.set(...size);
    return object;
  }
  function piping(parent, name, surface, points, width, closed = false) {
    const path = new T.CatmullRomCurve3(points.map(point => new T.Vector3(...point)), closed);
    return mesh(parent, name, new T.TubeGeometry(path, Math.max(12, points.length), width, 6, closed), surface);
  }

  const cap = group(model, 'Paddenstoelhoed');
  const capGeometry = new T.SphereGeometry(1, 72, 48);
  function capPoint(x, y, z) {
    const bulge = 1 - .16*y;
    return [1.38*x*bulge, 2.94 + .87*y + .17*Math.max(0,-y)*z*z, .93*z*bulge];
  }
  const capVertices = capGeometry.attributes.position;
  for (let i=0; i<capVertices.count; i++) {
    capVertices.setXYZ(i, ...capPoint(capVertices.getX(i), capVertices.getY(i), capVertices.getZ(i)));
  }
  capGeometry.computeVertexNormals();
  mesh(cap,'Bol gevormde hoed',capGeometry,plum);
  oval(cap,'Onderzijde',rim,[0,2.24,0],[.93,.155,.62]);
  for (let i=0; i<24; i++) {
    const angle = i*Math.PI/12;
    const radial = (x,y) => [Math.cos(angle)*x,y,Math.sin(angle)*x*.68];
    piping(cap,'Lamellen',plum,[radial(.6,2.129),radial(.75,2.148),radial(.88,2.19)],.009);
  }
  for (const [longitude, latitude, radius] of [[0,.35,.32],[.98,.12,.19],[-.98,.12,.19],[2.12,.32,.23],[-2.2,.43,.24],[3.14,-.15,.17]]) {
    // Concentric rings let the inlay follow the curvature of the cap.
    const positions = [], indices = [], steps = 48, rings = 10;
    for (let ring=0; ring<=rings; ring++) {
      for (let i=0; i<=steps; i++) {
        const a = i*Math.PI*2/steps;
        const r = ring/rings * radius;
        const u = longitude + Math.cos(a)*r*(.8-.22*Math.sin(a));
        const v = latitude + Math.sin(a)*r*1.17;
        const [x,y,z] = capPoint(Math.sin(u)*Math.cos(v),Math.sin(v),Math.cos(u)*Math.cos(v));
        positions.push(x+.018*Math.sin(u),y+.008*Math.sin(v),z+.018*Math.cos(u));
        if (ring && i) {
          const index = ring*(steps+1)+i;
          indices.push(index-steps-2,index-1,index);
          if (ring > 1) indices.push(index-steps-2,index,index-steps-1);
        }
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    mesh(cap,'Abrikooskleurige druppel',geometry,apricot);
  }

  const face = group(model,'Gezicht');
  oval(face,'Hoofd',skin,[0,1.955,.26],[.71,.56,.58]);
  for (const side of [-1,1]) {
    const eye = oval(face,'Oog',ink,[side*.265,2.025,.796],[.127,.18,.042]);
    eye.rotation.y = side*.32;
    oval(face,'Oogreflectie',highlight,[side*.265-.026,2.083,.836],[.031,.037,.009]).rotation.y = side*.32;
    oval(face,'Wang',cheek,[side*.42,1.90,.714],[.09,.043,.018]).rotation.y = side*.63;
    for (let i=0; i<3; i++) oval(face,'Sproet',rim,[side*(.376+.026*i),1.932+.008*(i%2),.753-.017*i],[.012,.011,.008]);
  }
  const smile = [];
  for (let i=0;i<=12;i++) {
    const x = -.168 + .336*i/12;
    const y = 1.807 + .058*(x/.168)**2;
    smile.push([x,y,.26+.58*Math.sqrt(1-(x/.71)**2-((y-1.955)/.56)**2)+.005]);
  }
  piping(face,'Glimlach',ink,smile,.015);

  const outfit = group(model,'Kleding');
  oval(outfit,'Tuniek',cream,[0,.9,0],[.59,.67,.43]);
  oval(outfit,'Kraag',skin,[0,1.42,.025],[.35,.27,.31]);
  for (const side of [-1,1]) {
    const front = (u,v) => {
      const y = .81 + .69*v;
      const theta = .34 + .29*(1-v) + u*(1.21 - .24*v);
      const girth = .59*Math.sqrt(Math.max(.23,1-((y-.9)/.75)**2));
      return [side*Math.sin(theta)*girth,y,.055+.45*Math.cos(theta)*girth/.59];
    };
    const vertices=[], indices=[];
    for (let row=0;row<=16;row++) {
      for (let col=0;col<=16;col++) {
        vertices.push(...front(col/16,row/16));
        const i = row*17+col;
        if(row && col) indices.push(i-18,i-17,i,i-18,i,i-1);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    mesh(outfit,'Gebogen vestpand',geometry,teal);
    piping(outfit,'Goudbies',gold,Array.from({length:13},(_,i)=>front(0,i/12)),.022);
    piping(outfit,'Zoom',gold,Array.from({length:13},(_,i)=>front(i/12,0)),.019);
    const arm = group(model,side < 0 ? 'Linkerarm' : 'Rechterarm');
    oval(arm,'Mouw',teal,[side*.525,1.29,.005],[.159,.24,.173]).rotation.z=side*.45;
    oval(arm,'Onderarm',skin,[side*.645,1.045,.049],[.116,.245,.129]).rotation.z=side*.44;
    oval(arm,'Hand',skin,[side*.735,.866,.095],[.119,.15,.123]).rotation.z=side*.28;
    oval(arm,'Duim',skin,[side*.666,.89,.169],[.055,.084,.057]);
    const shoe = group(model,side < 0 ? 'Linkerschoen' : 'Rechterschoen');
    shoe.position.x = side*.34;
    shoe.rotation.y = side*.26;
    oval(shoe,'Zool',sole,[0,.075,.15],[.325,.075,.408]);
    oval(shoe,'Schoenleer',leather,[0,.177,.15],[.314,.164,.401]);
    oval(shoe,'Wreefband',teal,[0,.242,.11],[.277,.102,.107]);
    oval(shoe,'Gesp',gold,[side*.09,.337,.11],[.068,.022,.061]);
  }
  const pin = [[.38,.755,.354],[.458,.685,.303],[.38,.622,.302],[.302,.685,.389]];
  piping(outfit,'Ruitvormige broche',gold,pin,.016,true);
}
