import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function buildGoldenDuck({model}) {
  const section=(name,parent=model)=>{
    const part=new T.Group();
    part.name=name;parent.add(part);return part;
  };
  const duck=section('Gouden eend');
  const body=section('Lichaam',duck), head=section('Kop',duck);
  const gold=new T.MeshPhysicalMaterial({
    color:0xeead2c,metalness:0.83,roughness:0.26,clearcoat:0.55,clearcoatRoughness:0.22,
  });
  const softGold=gold.clone();
  softGold.color.setHex(0xf6c059);softGold.roughness=0.32;
  const darkGold=gold.clone();
  darkGold.color.setHex(0xb87519);darkGold.roughness=0.34;
  const orange=new T.MeshPhysicalMaterial({
    color:0xe37528,metalness:0.18,roughness:0.29,clearcoat:0.45,
  });
  const lip=new T.MeshStandardMaterial({color:0x9d4418,roughness:0.47});
  const dark=new T.MeshPhysicalMaterial({color:0x17151c,roughness:0.16,clearcoat:0.85});
  const iris=new T.MeshStandardMaterial({color:0x68401c,metalness:0.28,roughness:0.32});
  const glint=new T.MeshBasicMaterial({color:0xfff5e1});
  const pedestalMat=new T.MeshStandardMaterial({color:0x152635,metalness:0.3,roughness:0.49});
  const sphere=new T.SphereGeometry(1,32,20);
  const fineSphere=new T.SphereGeometry(1,20,12);
  function mesh(parent,geometry,material,position=[0,0,0],scale=[1,1,1]) {
    const object=new T.Mesh(geometry,material);
    object.position.set(...position);object.scale.set(...scale);
    object.castShadow=!material.isMeshBasicMaterial;object.receiveShadow=!material.isMeshBasicMaterial;
    parent.add(object);return object;
  }
  function ellipsoid(parent,material,position,scale,fine=false){
    return mesh(parent,fine?fineSphere:sphere,material,position,scale);
  }

  function smoothNormals(geometry, source) {
    geometry.computeVertexNormals();
    const normals=geometry.attributes.normal;
    const fallback=source.attributes.normal;
    for(let i=0;i<normals.count;i++){
      if(Math.hypot(normals.getX(i),normals.getY(i),normals.getZ(i))<0.5){
        normals.setXYZ(i,fallback.getX(i),fallback.getY(i),fallback.getZ(i));
      }
    }
  }

  const bodyShape=sphere.clone();
  const bodyPoints=bodyShape.attributes.position;
  for(let i=0;i<bodyPoints.count;i++){
    const x=bodyPoints.getX(i), y=bodyPoints.getY(i), z=bodyPoints.getZ(i);
    const aft=Math.max(0,-z);
    bodyPoints.setXYZ(i,
      x*(0.66-0.10*aft),0.49*y+0.20*aft**3+0.07*z,
      z*(z<0?1.12:0.91));
  }
  smoothNormals(bodyShape,sphere);
  mesh(body,bodyShape,gold,[0,0.65,-0.13]);
  ellipsoid(body,gold,[0,0.88,0.40],[0.44,0.53,0.45]);
  const throat=ellipsoid(body,gold,[0,1.02,0.58],[0.37,0.49,0.34]);
  throat.rotation.x=0.21;

  head.position.set(0,1.32,0.49);
  ellipsoid(head,gold,[0,0.15,0.05],[0.445,0.407,0.44]);
  const beak=section('Snavel',head);
  function bill(upper) {
    const geo=sphere.clone(), positions=geo.attributes.position;
    for(let i=0;i<positions.count;i++){
      const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
      positions.setXYZ(i,x*(0.257-0.042*z),y*(upper?0.101:0.055)+0.018*z-0.027*z*z,z*0.302);
    }
    smoothNormals(geo,sphere);
    return geo;
  }
  mesh(beak,bill(true),orange,[0,0.013,0.511]);
  mesh(beak,bill(false),lip,[0,-0.051,0.514]);
  for(const side of [-1,1]){
    const nostril=ellipsoid(beak,lip,[side*0.091,0.096,0.59],[0.025,0.006,0.013],true);
    nostril.rotation.y=side*0.35;
    const eye=section(side<0?'Oog links':'Oog rechts',head);
    eye.position.set(side*0.356,0.196,0.264);
    eye.rotation.y=side*0.94;
    ellipsoid(eye,darkGold,[0,0,0],[0.119,0.127,0.057],true);
    ellipsoid(eye,iris,[0,0,0.041],[0.079,0.085,0.036],true);
    ellipsoid(eye,dark,[0,0,0.069],[0.061,0.066,0.025],true);
    ellipsoid(eye,glint,[-0.018,0.026,0.089],[0.017,0.017,0.008],true);
    ellipsoid(eye,glint,[0.024,-0.024,0.088],[0.007,0.007,0.005],true);
  }

  function featherGeometry() {
    const geometry=fineSphere.clone(),p=geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      p.setXYZ(i,x*(0.82+0.18*z),y*(0.82+0.18*z)+0.26*z*z,z);
    }
    smoothNormals(geometry,fineSphere);
    return geometry;
  }
  const feather=featherGeometry();
  for(const side of [-1,1]){
    const wing=section(side<0?'Vleugel links':'Vleugel rechts',duck);
    wing.position.set(side*0.48,0.70,-0.18);
    const base=ellipsoid(wing,darkGold,[side*0.041,0,0],[0.155,0.265,0.686]);
    base.rotation.x=0.15;
    const rows=[[],[]];
    for(let i=0;i<7;i++){
      const x=side*(0.125-0.003*i);
      const y=0.135-i*0.043, z=0.135-i*0.066;
      const transform=new T.Object3D();
      transform.position.set(x,y,z);
      transform.rotation.set(0.19+i*0.042,side*(-0.15-i*0.017),side*0.19);
      transform.scale.set(0.055,0.055,0.34-i*0.012);
      transform.updateMatrix();
      rows[i%2].push(feather.clone().applyMatrix4(transform.matrix));
    }
    rows.forEach((parts,i)=>{
      mesh(wing,mergeGeometries(parts),i?gold:softGold);
      parts.forEach(item=>item.dispose());
    });
  }
  const tail=section('Staartveren',duck);
  for(let i=-2;i<=2;i++){
    const plume=mesh(tail,feather,i%2?softGold:gold,[i*0.088,0.91,-0.97],[0.092,0.091,0.33-Math.abs(i)*0.024]);
    plume.rotation.set(0.46,-i*0.18,i*0.05);
  }
  const feet=section('Zwemvliezen',duck);
  const shape=new T.Shape();
  shape.moveTo(-0.09,0.15);
  shape.quadraticCurveTo(-0.14,0.015,-0.195,-0.18);
  shape.quadraticCurveTo(-0.175,-0.27,-0.075,-0.233);
  shape.quadraticCurveTo(-0.014,-0.325,0.055,-0.245);
  shape.quadraticCurveTo(0.16,-0.29,0.185,-0.18);
  shape.quadraticCurveTo(0.13,0.03,0.105,0.15);
  shape.closePath();
  const footGeo=new T.ExtrudeGeometry(shape,{depth:0.055,curveSegments:7,
    bevelEnabled:true,bevelThickness:0.024,bevelSize:0.024,bevelSegments:2}).rotateX(-Math.PI/2);
  for(const side of [-1,1]){
    ellipsoid(feet,orange,[side*0.24,0.22,0.13],[0.112,0.145,0.12],true);
    const foot=mesh(feet,footGeo,orange,[side*0.24,0.06,0.17]);
    foot.rotation.y=side*0.15;
  }

  const stage=section('Sokkel');
  mesh(stage,new T.CylinderGeometry(1.43,1.48,0.12,56),pedestalMat,[0,-0.07,0]);
  mesh(stage,new T.TorusGeometry(1.35,0.017,8,56).rotateX(-Math.PI/2),darkGold,[0,-0.006,0]);
  const track=(target,axis,angles)=>{
    const q=new T.Quaternion(),direction=new T.Vector3(...axis);
    return new T.QuaternionKeyframeTrack(target.uuid+'.quaternion',[0,0.55,1.10,1.65,2.2],
      angles.flatMap(angle=>q.setFromAxisAngle(direction,angle).toArray()));
  };
  return [new T.AnimationClip('Nieuwsgierig kijken',2.2,[
    track(head,[0,1,0],[0,-0.18,0.17,-0.06,0]),
    track(duck,[0,0,1],[0,0.033,-0.033,0.014,0]),
  ])];
}
