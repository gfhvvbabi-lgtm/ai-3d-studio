import * as T from 'three';

const families=[
  ['Hout',1.45,['timber','plank','straw','red']],
  ['Dakpannen',2.4,['clay','clayLight']],
  ['Rots',1.55,['stone','lightStone','dark','coal','copper']],
  ['Aarde',2.65,['dirt']],
  ['Pleister',1.6,['plaster']],
  ['Kasseien',2.2,['cobble']],
];
const byKey=new Map(families.flatMap(([label,span,keys],index)=>keys.map(key=>[key,{label,span,index}])));
let maps,loading;
export function prepareValleySurfaces(){
  if(!loading)loading=new T.ImageLoader().loadAsync(new URL('./assets/vallei/bouwmaterialen-hd.webp',import.meta.url).href)
    .then(image=>{
      maps=families.map((_,i)=>{
        const canvas=document.createElement('canvas');
        const size=image.width/3;
        canvas.width=canvas.height=size;
        canvas.getContext('2d').drawImage(image,i%3*size,Math.floor(i/3)*size,size,size,0,0,size,size);
        const texture=new T.CanvasTexture(canvas);
        texture.wrapS=texture.wrapT=T.RepeatWrapping;
        texture.colorSpace=T.SRGBColorSpace;
        texture.anisotropy=4;
        return texture;
      });
    }).catch(error=>{loading=null;throw error;});
  return loading;
}

export function valleySurface(key){
  const family=byKey.get(key);
  if(!maps||!family)return undefined;
  return {map:maps[family.index].clone()};
}

export function surfaceUV(geometry,key){
  const family=byKey.get(key);
  if(!family)return;
  const position=geometry.attributes.position, normal=geometry.attributes.normal;
  const uv=new Float32Array(position.count*2);
  for(let i=0;i<position.count;i++){
    const dx=Math.abs(normal.getX(i)),dy=Math.abs(normal.getY(i)),dz=Math.abs(normal.getZ(i));
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    uv[i*2]=(dx>dy&&dx>dz?z:x)/family.span;
    uv[i*2+1]=(dy>=dx&&dy>=dz?z:y)/family.span;
  }
  geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
}
