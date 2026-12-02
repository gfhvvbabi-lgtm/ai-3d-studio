import * as T from 'three';

export function addValleyGrass(group,terrain,place) {
  const {width, height, widthSegments:columns, heightSegments:rows}=terrain.parameters;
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
  const surface=new T.MeshStandardMaterial({name:'Bladspriet · schaduw aan de voet',vertexColors:true,
    side:T.DoubleSide,roughness:.92});
  const base=new T.Color(),end=new T.Color(),light=new T.Color();
  const blossom=new T.Color(0xeecd6b);
  const tileSize=14;
  for(let tz=-height/2+1;tz<height/2-1;tz+=tileSize){
    for(let tx=-width/2+1;tx<width/2-1;tx+=tileSize){
      const xy=[],rgb=[],indices=[];
      function point(x,y,z,color){
        xy.push(x-tx,y,z-tz);rgb.push(color.r,color.g,color.b);
      }
      const village=Math.hypot((tx+tileSize/2+6)/31,(tz+tileSize/2+2)/29)<1.17;
      const spacing=village?.47:.79;
      for(let z=tz;z<Math.min(tz+tileSize,height/2-1);z+=spacing){
        for(let x=tx;x<Math.min(tx+tileSize,width/2-1);x+=spacing){
          const px=x+random()*spacing*.84,pz=z+random()*spacing*.84;
          if(px>=width/2-.17||pz>=height/2-.17)continue;
          const groundY=ground(px,pz);
          if(groundY<.57||Math.abs(ground(px+.12,pz)-groundY)>.10||Math.abs(ground(px,pz+.12)-groundY)>.10)continue;
          const type=place(px,pz,groundY);
          if(!type)continue;
          const drift=.53+.21*Math.sin(px*.83+pz*.41)+.24*Math.cos(pz*.69-px*.28);
          if(random()>.39+drift*.52)continue;
          const wet=type==='bank';
          const tuftHeight=(wet?.30:.20)*(.49+random()*.91);
          const leafCount=random()>.31?4:3;
          for(let leaf=0;leaf<leafCount;leaf++){
            const angle=random()*6.283,dx=Math.sin(angle),dz=Math.cos(angle);
            const bx=px+(random()-.5)*.19,bz=pz+(random()-.5)*.19;
            const y=ground(bx,bz)-.02;
            const h=tuftHeight*(.67+random()*.54),w=(.026+random()*.021)*(wet?.91:1);
            const bend=h*(.26+random()*.45);
            base.setHex(wet?0x345f2b:0x426e2e);
            end.setHex(wet?0xa9bb54:0xa0bc4c);
            base.lerp(end,random()*.33);
            light.copy(base).lerp(end,.47+random()*.15);
            const i=xy.length/3;
            point(bx-dz*w,y,bz+dx*w,base);
            point(bx+dz*w,y,bz-dx*w,base);
            point(bx+dx*bend*.31-dz*w*.62,y+h*.60,bz+dz*bend*.31+dx*w*.62,light);
            point(bx+dx*bend*.31+dz*w*.62,y+h*.60,bz+dz*bend*.31-dx*w*.62,light);
            point(bx+dx*bend,y+h,bz+dz*bend,wet&&leaf===0&&drift>.72?blossom:end);
            indices.push(i,i+1,i+2,i+1,i+3,i+2,i+2,i+3,i+4);
          }
        }
      }
      if(!indices.length)continue;
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(xy,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      geo.setIndex(indices);geo.computeVertexNormals();
      const mesh=new T.Mesh(geo,surface);
      mesh.name='Graspollen';mesh.position.set(tx,0,tz);group.add(mesh);
    }
  }
}
