import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

export function buildOak({model,scene,renderer,park=false}){
  let seed=812907;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const range=(a,b)=>a+(b-a)*rand(), V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), TAU=Math.PI*2;
  const root=new T.Group();root.name='OAK — Oude zomereik';model.add(root);
  const woodColor=new T.Color(0x826b50), mossColor=new T.Color(0x52613c);
  let bark;
  if (!park) {
    const barkCanvas=document.createElement('canvas');barkCanvas.width=512;barkCanvas.height=1024;
    const ctx=barkCanvas.getContext('2d');ctx.fillStyle='#b9ac96';ctx.fillRect(0,0,512,1024);
    for(let i=0;i<180;i++){
      let x=range(0,512),y=range(-150,1024),len=range(90,650),w=range(.5,8);
      ctx.strokeStyle=i%4===0?'rgba(246,234,203,.45)':'rgba(36,26,18,.26)';ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);
      for(let k=1;k<=8;k++){x+=range(-8,8);ctx.lineTo(x,y+len*k/8)}ctx.stroke();
    }
    for(let i=0;i<16000;i++){ctx.fillStyle=i%2?'rgba(255,255,255,.07)':'rgba(0,0,0,.07)';ctx.fillRect(range(0,512),range(0,1024),range(1,4),range(1,10))}
    bark=new T.CanvasTexture(barkCanvas);bark.colorSpace=T.SRGBColorSpace;bark.wrapS=bark.wrapT=T.RepeatWrapping;bark.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  }
  const wood=new T.MeshStandardMaterial({map:bark??null,bumpMap:bark??null,bumpScale:.055,vertexColors:true,roughness:.96});
  const leafMats=[0x3c6825,0x537e30,0x6b9038,0x86a346].map(color=>new T.MeshStandardMaterial({color,roughness:.86,side:T.DoubleSide}));
  const silhouette=[[-.05,0],[-.32,.12],[-.24,.23],[-.48,.36],[-.31,.45],[-.49,.57],[-.28,.65],[-.36,.78],[-.13,.91],[0,1],[.14,.91],[.36,.78],[.28,.65],[.49,.57],[.31,.45],[.48,.36],[.24,.23],[.32,.12],[.05,0]];
  const leafShape=park ? silhouette.filter((_,i)=>i%2===0) : silhouette;
  const lp=[],lc=[],li=[];
  lp.push(0,.52,.085);lc.push(.9,.95,.8);
  for(const [x,y] of leafShape){lp.push(x,y,Math.abs(x)*-.07);lc.push(.74+y*.22,.82+y*.16,.67+y*.27)}
  for(let i=0;i<leafShape.length;i++)li.push(0,1+i,1+(i+1)%leafShape.length);
  const leafGeo=new T.BufferGeometry();leafGeo.setAttribute('position',new T.Float32BufferAttribute(lp,3));leafGeo.setAttribute('color',new T.Float32BufferAttribute(lc,3));leafGeo.setIndex(li);leafGeo.computeVertexNormals();leafMats.forEach(m=>m.vertexColors=true);
  const trunkCurve=new T.CatmullRomCurve3([V(0,0,0),V(-.14,1.3,.09),V(.12,2.7,.12),V(.04,4,-.17),V(-.33,5.6,-.15),V(-.12,7.2,.15),V(.12,8.35,.03)]);
  let branchCount=0,leafCount=0,woodTriangles=0;
  function batch(){return {p:[],uv:[],c:[],idx:[]}}
  function tube(b,curve,r0,r1,sides,segments,phase=0,rootFlare=false){
    branchCount++;const first=b.p.length/3,frames=curve.computeFrenetFrames(segments,false),length=curve.getLength();
    for(let j=0;j<=segments;j++){const t=j/segments,p=curve.getPointAt(t),n=frames.normals[j],bn=frames.binormals[j];
      for(let k=0;k<=sides;k++){const a=TAU*(k%sides)/sides,base=T.MathUtils.lerp(r0,r1,Math.pow(t,.77)),rough=1+.09*Math.sin(a*5+phase+t*4)+.065*Math.cos(a*9-phase+t*9);
        const flare=rootFlare?1+Math.exp(-t*14)*(.2+.17*Math.sin(a*7)):1;
        const rad=base*rough*flare;const q=p.clone().addScaledVector(n,Math.cos(a)*rad).addScaledVector(bn,Math.sin(a)*rad);
        b.p.push(q.x,q.y,q.z);b.uv.push(k/sides*(rootFlare?2:1),t*length/2);
        const shade=.77+.23*(.5+.5*Math.sin(a*11+t*16+phase));const c=woodColor.clone().lerp(mossColor,rootFlare?Math.max(0,1-t*6)*(.25+.2*Math.sin(a*3+phase)):0).multiplyScalar(shade);
        b.c.push(c.r,c.g,c.b);
      }
    }
    for(let j=0;j<segments;j++)for(let k=0;k<sides;k++){const a=first+j*(sides+1)+k,d=a+sides+1;b.idx.push(a,a+1,d,a+1,d+1,d)}
  }
  function finishWood(b,parent,name){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));g.setAttribute('color',new T.Float32BufferAttribute(b.c,3));g.setIndex(b.idx);g.computeVertexNormals();g.computeBoundingSphere();woodTriangles+=b.idx.length/3;const m=new T.Mesh(g,wood);m.name=name;m.castShadow=m.receiveShadow=true;parent.add(m)}
  const base=batch();tube(base,trunkCurve,.62,.045,park?14:48,park?22:100,1,true);
  for(let i=0;i<10;i++){const a=i*TAU/10+range(-.16,.16),d=range(1.25,2.2),p=V(Math.cos(a),0,Math.sin(a));const curve=new T.CatmullRomCurve3([V(0,.48,0),p.clone().multiplyScalar(.6).add(V(0,.28,0)),p.clone().multiplyScalar(d*.65).add(V(0,.09,0)),p.clone().multiplyScalar(d).add(V(0,-.045,0))]);tube(base,curve,range(.14,.28),.012,park?5:12,park?5:16,a)}
  finishWood(base,root,'Stam en oppervlakkige wortels');
  const animated=[],dummy=new T.Object3D();
  function addLeaf(arr,p,dir,size){const q=p.clone();dummy.position.copy(q);const axis=dir.clone().normalize();dummy.quaternion.setFromUnitVectors(V(0,1,0),axis);dummy.rotateY(range(0,TAU));dummy.rotateX(range(-.5,.5));dummy.scale.set(size*(park?.82:.63),size,size);dummy.updateMatrix();arr[Math.min(3,Math.floor(rand()*4))].push(dummy.matrix.clone());leafCount++}
  function makeBranch(start,dir,len,bend){const mid=start.clone().addScaledVector(dir,len*.48).add(V(range(-.18,.18),len*.08,range(-.18,.18)));const end=start.clone().addScaledVector(dir,len).add(V(range(-.22,.22),bend,range(-.22,.22)));return new T.CatmullRomCurve3([start,mid,end])}
  const crownBranches=park?10:14;
  for(let i=0;i<crownBranches;i++){
    const t=.28+i*.047*14/crownBranches,origin=trunkCurve.getPointAt(t),a=i*2.399+range(-.26,.26);
    const group=new T.Group();group.position.copy(origin);group.name='Kroonvertakking '+(i+1);root.add(group);animated.push(group);
    const b=batch(),arr=[[],[],[],[]],dir=V(Math.cos(a),range(.18,.48),Math.sin(a)).normalize();
    const length=(3.55*Math.sin(Math.PI*(.18+i/17*14/crownBranches))+.45)*range(.84,1.14);
    const primary=makeBranch(V(),dir,length,range(.45,.95));tube(b,primary,range(.16,.25)*(1-i*.035),.025,park?7:14,park?8:24,a);
    for(let j=0;j<(park?4:6);j++){
      const u=.27+j*(park?.19:.13),p=primary.getPointAt(u),aa=a+(j%2?1:-1)*range(.48,1.23);
      const sd=V(Math.cos(aa),range(.4,.95),Math.sin(aa)).normalize(),sl=range(1.05,1.75)*(1-u*.32);
      const secondary=makeBranch(p,sd,sl,range(.1,.45));tube(b,secondary,range(.045,.075),.009,park?5:9,park?4:12,aa);
      for(let k=0;k<(park?2:4);k++){
        const v=.28+k*(park?.58:.22),p2=secondary.getPointAt(v),ta=aa+(k%2?1:-1)*range(.45,1.8);
        const td=V(Math.cos(ta),range(.35,1.2),Math.sin(ta)).normalize();
        const twig=makeBranch(p2,td,range(.47,.95),range(.05,.2));tube(b,twig,.019,.003,park?3:6,park?2:6,ta);
        for(let l=0;l<(park?2:3);l++){
          const q=twig.getPointAt(.36+l*(park?.53:.27)),fa=ta+(l-1)*1.1,fd=V(Math.cos(fa),range(.2,.8),Math.sin(fa)).normalize();
          const tip=makeBranch(q,fd,range(.25,.5),.05);tube(b,tip,.008,.0018,park?3:5,park?1:4,fa);
          for(let m=0;m<(park?5:18);m++){
            const along=range(.12,1),p3=tip.getPointAt(along),angle=range(0,TAU),spread=range(.015,.23);
            const outward=V(Math.cos(angle),range(-.5,.65),Math.sin(angle)).normalize();
            p3.addScaledVector(outward,spread);addLeaf(arr,p3,outward.addScaledVector(fd,.45),range(park?.56:.19,park?.91:.34));
          }
        }
      }
    }
    finishWood(b,group,'Takken en twijgen '+(i+1));
    for(let j=0;j<arr.length;j++){const m=new T.InstancedMesh(leafGeo,leafMats[j],arr[j].length);m.name='Eikenbladeren '+(i+1)+' / '+(j+1);arr[j].forEach((matrix,index)=>m.setMatrixAt(index,matrix));m.instanceMatrix.needsUpdate=true;m.computeBoundingBox();m.computeBoundingSphere();m.castShadow=true;m.receiveShadow=true;group.add(m)}
  }
  if (park) return;
  const clips=[];const tracks=[];
  for(let i=0;i<animated.length;i++){
    const g=animated[i],phase=i*.61,qs=[];
    for(let j=0;j<=8;j++){const t=j/8*TAU;const q=new T.Quaternion().setFromEuler(new T.Euler(.018*Math.sin(t+phase),.008*Math.sin(t+phase*.6),.024*Math.sin(t+phase+1)));qs.push(...q.toArray())}
    tracks.push(new T.QuaternionKeyframeTrack(g.uuid+'.quaternion',[0,.75,1.5,2.25,3,3.75,4.5,5.25,6],qs))
  }
  clips.push(new T.AnimationClip('Zachte wind',6,tracks));
  const pm=new T.PMREMGenerator(renderer),room=new RoomEnvironment();let env;
  try{env=pm.fromScene(room,.05);scene.environment=env.texture}finally{room.dispose();pm.dispose()}
  root.userData={species:'Quercus robur (artistieke interpretatie)',branchCount,leafCount,woodTriangles,leafTriangles:leafCount*leafShape.length};
  return {clips,stats:root.userData,cleanup(){scene.environment=null;env?.dispose()}};
}
