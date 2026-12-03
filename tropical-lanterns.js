import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildHeritageLantern } from './preview/engine/heritage-lantern.mjs';

export const lanternSites=[
  [-4.6,8.35],[5.3,1.05],[13.2,3.8],[5.2,18.3],[29.9,3.45],[35.3,-10.9],
  [49.3,-20.3],[-45.9,21.3],[-46.2,35.6],[-46.4,-5.3],[-44.8,-15.1],[-13.65,38.85],
];

export function addValleyLanterns(root,ground,free){
  const template=new T.Group();
  buildHeritageLantern({model:template}).setLit(true);
  template.updateMatrixWorld(true);
  const groups=new Map();
  template.traverse(object=>{
    if(!object.isMesh)return;
    const g=object.geometry.index?object.geometry.toNonIndexed():object.geometry.clone();
    g.applyMatrix4(object.matrixWorld).translate(-.315,0,0);
    for(const key of Object.keys(g.attributes))if(key!=='position'&&key!=='normal')g.deleteAttribute(key);
    if(!g.attributes.normal)g.computeVertexNormals();
    if(!groups.has(object.material))groups.set(object.material,[]);
    groups.get(object.material).push(g);
    object.geometry.dispose();
  });
  const shared=[...groups].map(([material,parts])=>{
    const geometry=mergeGeometries(parts);
    parts.forEach(part=>part.dispose());
    return {geometry,material};
  });
  const lanterns=new T.Group();
  lanterns.name='Erfgoedlantaarns';
  lanterns.userData.worldArea=true;
  root.add(lanterns);
  const offsets=[[0,0]];
  for(const radius of [.55,1.10,1.65,2.2])
    for(let i=0;i<8;i++)offsets.push([Math.cos(i*Math.PI/4)*radius,Math.sin(i*Math.PI/4)*radius]);
  for(const [siteX,siteZ] of lanternSites){
    const spot=offsets.map(([dx,dz])=>[siteX+dx,siteZ+dz]).find(([x,z])=>
      free(x,z)&&ground(x,z)>.7&&lanterns.children.every(post=>Math.hypot(x-post.position.x,z-post.position.z)>2.6));
    if(!spot)continue;
    const [x,z]=spot;
    const post=new T.Group();
    post.name='Lantaarnpaal '+(lanterns.children.length+1);
    post.userData.worldObject=true;
    post.userData.walkBoxes=[[0,.35,0,.39,.7,.39,0],[0,1.58,0,.15,2.1,.15,0]];
    post.position.set(x,ground(x,z)-.06,z);
    post.scale.setScalar(.78);
    post.rotation.y=lanterns.children.length%2?.2:Math.PI-.3;
    for(const {geometry,material} of shared)post.add(new T.Mesh(geometry,material));
    const bulb=new T.Object3D();
    bulb.position.set(-.49,3.13,0);
    bulb.userData.lanternSocket=true;
    post.add(bulb);
    lanterns.add(post);
  }
  return lanterns;
}
