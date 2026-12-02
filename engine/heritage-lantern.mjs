import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function buildHeritageLantern({model}) {
  const scale=0.003;
  const x=pixel=>(pixel-780)*scale;
  const y=pixel=>(1477-pixel)*scale;
  const poleX=x(885), lampX=x(721);
  const group=(name,parent=model)=>{
    const node=new T.Group();node.name=name;parent.add(node);return node;
  };
  const pole=group('Paal en voet');
  const curl=group('Smeedijzeren krul');
  const lantern=group('Lantaarn');
  const roof=group('Kap en ophanging',lantern);
  const casing=group('Frame en glas',lantern);
  const inner=group('Lamp',lantern);
  const iron=new T.MeshPhysicalMaterial({
    color:0x720c13,metalness:0.38,roughness:0.34,clearcoat:0.42,clearcoatRoughness:0.28,
  });
  const edge=iron.clone();
  edge.color.setHex(0x9b2428);
  const glass=new T.MeshPhysicalMaterial({
    color:0xffe6a3,emissive:0xffa743,emissiveIntensity:0.56,roughness:0.22,metalness:0,
    transparent:true,opacity:0.8,depthWrite:false,side:T.DoubleSide,
  });
  const lightMaterial=new T.MeshStandardMaterial({
    color:0xffd77f,emissive:0xffa039,emissiveIntensity:1.55,roughness:0.32,
  });
  const mesh=(parent,name,geometry,material,position=[0,0,0])=>{
    const node=new T.Mesh(geometry,material);
    node.name=name;node.position.set(...position);
    node.castShadow=!material.transparent;
    node.receiveShadow=!material.transparent;
    parent.add(node);return node;
  };
  const cylinder=(parent,name,px,top,bottom,rTop,rBottom,material=iron,segments=32)=>{
    const height=y(top)-y(bottom);
    return mesh(parent,name,new T.CylinderGeometry(rTop,rBottom,height,segments),material,
      [px,(y(top)+y(bottom))/2,0]);
  };
  const lathe=(parent,name,px,profile,material=iron)=>{
    const points=profile.map(([radius,pixel])=>new T.Vector2(radius,y(pixel)));
    const geometry=new T.LatheGeometry(points,36);
    const normals=geometry.attributes.normal;
    const middle=(points[0].y+points.at(-1).y)/2;
    for(let i=0;i<normals.count;i++){
      if(Math.hypot(normals.getX(i),normals.getY(i),normals.getZ(i))<0.5) {
        normals.setXYZ(i,0,geometry.attributes.position.getY(i)>=middle?1:-1,0);
      }
    }
    geometry.normalizeNormals();
    return mesh(parent,name,geometry,material,[px,0,0]);
  };
  lathe(pole,'Gegoten voet',poleX,[
    [0,1477],[0.085,1477],[0.090,1466],[0.105,1320],[0.102,1144],[0.094,1111],
    [0.075,1093],[0.077,1088],[0.088,1083],[0.082,1076],[0.035,1075],[0,1075],
  ]);
  cylinder(pole,'Lange paal',poleX,245,1080,0.030,0.032);
  const centerline=new T.CatmullRomCurve3([
    [885,259],[883,203],[867,147],[838,104],[795,76],[746,67],[704,74],
    [670,100],[650,141],[648,182],[661,218],[689,247],[723,263],
    [754,258],[778,241],[795,215],[791,195],[776,180],[754,174],
    [737,179],[727,191],[728,205],[737,225],[749,227],[756,219],[755,214],
  ].map(([px,py])=>new T.Vector3(x(px),y(py),0)));
  const tubeSegments=144, radial=12;
  const frames=centerline.computeFrenetFrames(tubeSegments,false);
  const vertices=[], indices=[];
  for(let i=0;i<=tubeSegments;i++){
    const t=i/tubeSegments, center=centerline.getPointAt(t);
    const radius=T.MathUtils.lerp(0.031,0.011,t**0.83);
    for(let j=0;j<=radial;j++){
      const angle=j/radial*Math.PI*2;
      const p=center.clone().addScaledVector(frames.normals[i],radius*Math.cos(angle))
        .addScaledVector(frames.binormals[i],radius*Math.sin(angle));
      vertices.push(p.x,p.y,p.z);
      if(i<tubeSegments && j<radial){
        const a=i*(radial+1)+j,b=a+radial+1;
        indices.push(a,a+1,b,a+1,b+1,b);
      }
    }
  }
  const spiral=new T.BufferGeometry();
  spiral.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  spiral.setIndex(indices);spiral.computeVertexNormals();
  mesh(curl,'Doorlopende taps toelopende krul',spiral,iron);
  mesh(curl,'Afgerond uiteinde',new T.SphereGeometry(0.011,12,8),iron,centerline.getPointAt(1).toArray());

  cylinder(roof,'Ophangpen',lampX,260,307,0.020,0.024);
  lathe(roof,'Kraag',lampX,[[0,330],[0.070,330],[0.109,324],[0.112,313],[0.087,306],[0.033,300],[0,300]]);
  lathe(roof,'Klokvormige kap',lampX,[
    [0,401],[0.32,401],[0.325,396],[0.312,391],[0.268,380],[0.236,365],
    [0.211,342],[0.180,327],[0.147,321],[0,321],
  ]);
  lathe(roof,'Omgerolde kaprand',lampX,[[0.302,400],[0.319,401],[0.327,397],[0.322,394],[0.307,393]],edge);

  const top=0.284,bottom=0.110, yt=y(398),yb=y(568), sides=6;
  const corners=radius=>Array.from({length:sides},(_,i)=>{
    const a=(i+0.5)/sides*2*Math.PI;
    return [lampX+radius*Math.cos(a),radius*Math.sin(a)];
  });
  const upper=corners(top),lower=corners(bottom);
  const panes=[], ribs=[];
  const upAxis=new T.Vector3(0,1,0);
  for(let i=0;i<sides;i++){
    const next=(i+1)%sides;
    const points=[
      [upper[i][0],yt,upper[i][1]],[lower[i][0],yb,lower[i][1]],
      [lower[next][0],yb,lower[next][1]],[upper[next][0],yt,upper[next][1]],
    ];
    const pane=new T.BufferGeometry();
    pane.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
    pane.setIndex([0,2,1,0,3,2]);pane.computeVertexNormals();
    panes.push(pane);
    const a=new T.Vector3(...points[0]),b=new T.Vector3(...points[1]);
    const axis=a.clone().sub(b);
    const rib=new T.CylinderGeometry(0.0145,0.012,axis.length(),8);
    const q=new T.Quaternion().setFromUnitVectors(upAxis,axis.normalize());
    rib.applyQuaternion(q).translate(...a.add(b).multiplyScalar(0.5).toArray());
    ribs.push(rib);
  }
  mesh(casing,'Zes glasvlakken',mergeGeometries(panes),glass);
  mesh(casing,'Zes rode spijlen',mergeGeometries(ribs),iron);
  for(const geometry of [...panes,...ribs])geometry.dispose();
  cylinder(casing,'Onderste ring',lampX,556,582,0.122,0.097,iron,6);
  lathe(casing,'Afgeronde onderkap',lampX,[[0,600],[0.050,600],[0.083,595],[0.098,586],[0.101,576],[0,576]]);
  const bulb=mesh(inner,'Lampbol',new T.SphereGeometry(0.095,24,16),lightMaterial,[lampX,y(417),0]);
  bulb.scale.y=1.16;
  const point=new T.PointLight(0xffad48,1.3,1.7,2);
  point.position.set(lampX,y(434),0);
  point.name='Warm licht';
  inner.add(point);

  return {
    setLit(lit){
      point.visible=lit;
      lightMaterial.emissiveIntensity=lit?1.55:0;
      glass.emissiveIntensity=lit?0.56:0;
      glass.opacity=lit?0.8:0.48;
    },
  };
}
