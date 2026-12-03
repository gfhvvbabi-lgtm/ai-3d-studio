import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

let templates,groundTexture,loading;
const asset=name=>new URL('./assets/vallei/'+name,import.meta.url).href;

export function prepareValleyGrass(){
  if(!loading) {
    loading=Promise.all([
      new GLTFLoader().loadAsync(asset('graspollen-hd.glb')),
      new T.TextureLoader().loadAsync(asset('grasbodem-hd.webp')),
    ]).then(([gltf,texture])=>{
      templates=gltf.scene.children.filter(node=>node.isMesh);
      texture.colorSpace=T.SRGBColorSpace;
      texture.wrapS=texture.wrapT=T.RepeatWrapping;
      texture.repeat.set(154/3.2,108/3.2);
      texture.anisotropy=4;
      groundTexture=texture;
    }).catch(error=>{loading=null;throw error;});
  }
  return loading;
}

export function paintValleyGrass(terrain,soil,hasGrass){
  if(!groundTexture)return soil;
  const grass=soil.clone();
  grass.name='Grasbodem HD';
  grass.map=groundTexture.clone();
  const positions=terrain.attributes.position;
  const index=terrain.index;
  const land=[],green=[];
  for(let i=0;i<index.count;i+=3){
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
    const list=[a,b,c].every(j=>hasGrass(positions.getX(j),positions.getY(j),positions.getZ(j)))?green:land;
    list.push(a,b,c);
  }
  terrain.setIndex(land.concat(green));
  terrain.clearGroups();
  terrain.addGroup(0,land.length,0);
  terrain.addGroup(land.length,green.length,1);
  return [soil,grass];
}

export function addValleyGrass(group,terrain,place){
  if(!templates?.length)return;
  const {width,height,widthSegments:columns,heightSegments:rows}=terrain.parameters;
  const vertices=terrain.attributes.position;
  function ground(x,z){
    const u=(x/width+.5)*columns,v=(z/height+.5)*rows;
    const i=Math.floor(u),j=Math.floor(v),dx=u-i,dz=v-j;
    const a=vertices.getY(j*(columns+1)+i),b=vertices.getY(j*(columns+1)+i+1);
    const c=vertices.getY((j+1)*(columns+1)+i),d=vertices.getY((j+1)*(columns+1)+i+1);
    return dx+dz<=1?a+(b-a)*dx+(c-a)*dz:d+(c-d)*(1-dx)+(b-d)*(1-dz);
  }
  let seed=84613;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const variants=[0,2].map(index=>({
    geometry:templates[index].geometry.clone(),
    material:templates[index].material.clone(),
  }));
  for(const {material} of variants){
    material.name='Poly Haven · Grass Medium 02';
    material.map=material.map.clone();
    material.normalMap=material.normalMap.clone();
    material.map.anisotropy=4;
    material.normalMap.anisotropy=4;
    material.normalScale.set(.38,.38);
    material.emissive.setHex(0x46602b);
    material.emissiveIntensity=.36;
    material.alphaTest=.26;
    material.color.setHex(0xcad49c);
  }

  const tileSize=20,pose=new T.Object3D(),tint=new T.Color();
  for(let tz=-height/2+1;tz<height/2-1;tz+=tileSize){
    for(let tx=-width/2+1;tx<width/2-1;tx+=tileSize){
      const plots=[[],[]];
      const village=Math.hypot((tx+tileSize/2+6)/31,(tz+tileSize/2+2)/29)<1.17;
      const spacing=village?.91:1.75;
      for(let z=tz;z<Math.min(tz+tileSize,height/2-1);z+=spacing){
        for(let x=tx;x<Math.min(tx+tileSize,width/2-1);x+=spacing){
          const px=x+random()*spacing*.84,pz=z+random()*spacing*.84;
          if(px>=width/2-.17||pz>=height/2-.17)continue;
          const groundY=ground(px,pz);
          if(groundY<.57||Math.abs(ground(px+.12,pz)-groundY)>.10||Math.abs(ground(px,pz+.12)-groundY)>.10)continue;
          const type=place(px,pz,groundY);
          if(!type)continue;
          const patch=.51+.26*Math.sin(px*.79+pz*.43)+.19*Math.cos(pz*.68-px*.34);
          if(random()>.24+patch*.47)continue;
          const wet=type==='bank';
          const variant=random()<(wet?.61:village?.29:.08)?1:0;
          const breadth=(wet?2.65:2.40)*(.76+random()*.61);
          const tall=(wet?2.16:1.78)*(.76+random()*.52);
          pose.position.set(px-tx,groundY-.012,pz-tz);
          pose.rotation.set(0,random()*2*Math.PI,0);
          pose.scale.set(breadth,tall,breadth);
          pose.updateMatrix();
          tint.setHex(wet?0xd4e6a3:0xf3ebbd);
          tint.multiplyScalar(.83+random()*.17);
          plots[variant].push([pose.matrix.clone(),tint.clone()]);
        }
      }
      plots.forEach((instances,index)=>{
        if(!instances.length)return;
        const {geometry,material}=variants[index];
        const mesh=new T.InstancedMesh(geometry,material,instances.length);
        mesh.name='HD-graspollen';mesh.position.set(tx,0,tz);
        instances.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color);});
        mesh.computeBoundingSphere();
        group.add(mesh);
      });
    }
  }
}
