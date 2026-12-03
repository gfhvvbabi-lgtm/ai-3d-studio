import * as T from 'three';

export function makeFirstPerson(){
  // Render the arms in a separate pass so walls and terrain cannot hide the hands.
  const scene=new T.Scene();
  scene.add(new T.HemisphereLight(0xffefd9,0x927969,1.9));
  const sun=new T.DirectionalLight(0xffedcf,2.1);
  sun.position.set(-2,3,1);scene.add(sun);
  const camera=new T.PerspectiveCamera(54,1,.025,5);
  const left=new T.Group(),right=new T.Group(),tools=new T.Group();
  scene.add(left,right);right.add(tools);
  const wood=0x875032,skin=0xef9f73,red=0xb41a17,cream=0xffecd4;
  const materials=new Map();
  function mesh(parent,geo,color,x,y,z){
    if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.78}));
    const item=new T.Mesh(geo,materials.get(color));
    item.position.set(x,y,z);parent.add(item);return item;
  }
  function box(p,c,x,y,z,a,b,d){return mesh(p,new T.BoxGeometry(a,b,d),c,x,y,z);}
  function tube(p,c,x,y,z,a,b,h){return mesh(p,new T.CylinderGeometry(a,b,h,10),c,x,y,z);}
  for(const [arm,sign] of [[left,-1],[right,1]]){
    const sleeve=tube(arm,red,sign*.044,-.075,.105,.068,.084,.25);
    sleeve.rotation.x=.87;sleeve.rotation.z=-sign*.19;
    const cuff=tube(arm,cream,sign*.012,-.014,.016,.051,.056,.06);
    cuff.rotation.x=.87;cuff.rotation.z=-sign*.19;
    const palm=mesh(arm,new T.SphereGeometry(.055,12,8),skin,0,.012,-.024);
    palm.scale.set(1,1.04,1.24);
    const thumb=mesh(arm,new T.SphereGeometry(.024,8,6),skin,-sign*.042,.037,-.034);
    thumb.scale.set(1,1.18,1.03);
  }
  const equipment={};
  function tool(name,model,head){
    const holder=new T.Group();
    holder.name=name;holder.position.set(0,.026,-.037);
    holder.rotation.set(-.22,0,-.31);
    equipment[name]=holder;tools.add(holder);
    if(model==='rod'){
      tube(holder,wood,0,.11,0,.015,.022,.49);
      const tip=tube(holder,0x755537,0,.42,0,.004,.014,.28);
      tip.rotation.z=-.055;
      box(holder,head,-.029,.05,0,.053,.08,.05);
      const line=tube(holder,0xceceac,.012,.37,.025,.002,.002,.32);
      line.rotation.x=-.12;
    }else{
      tube(holder,wood,0,.09,0,.021,.027,.41);
      if(model==='axe'){
        const blade=box(holder,head,.052,.245,0,.126,.112,.042);
        blade.rotation.z=.14;
        box(holder,0xe0c2a0,.111,.254,0,.012,.102,.049);
      }else{
        box(holder,head,0,.253,0,.20,.045,.042);
        for(const sign of [-1,1]){
          const side=mesh(holder,new T.ConeGeometry(.023,.105,4),head,sign*.129,.229,0);
          side.rotation.z=-sign*2.15;
        }
      }
    }
  }
  tool('basicPick','pick',0x626e76);tool('pick','pick',0x9ca49d);tool('copperPick','pick',0xcf783c);
  tool('basicAxe','axe',0x717e80);tool('axe','axe',0xb7bbb0);
  tool('basicRod','rod',0x6f7776);tool('rod','rod',0x4ea0a6);
  for(const [name,color] of [['sword',0xcd874f],['silverSword',0xc2d6e8]]){
    const sword=new T.Group();
    sword.name=name;
    sword.position.set(0,.026,-.037);
    sword.rotation.set(-.19,0,-.28);
    equipment[name]=sword;tools.add(sword);
    tube(sword,wood,0,.026,0,.017,.021,.135);
    box(sword,0x96673b,0,.114,0,.18,.035,.057);
    box(sword,color,0,.28,0,.068,.30,.035);
    mesh(sword,new T.ConeGeometry(.040,.075,4),color,0,.463,0).rotation.y=Math.PI/4;
  }
  const shield=new T.Group();
  left.add(shield);
  const plate=tube(shield,0xb97f48,0,.025,-.090,.19,.15,.035);
  plate.rotation.x=Math.PI/2;
  const boss=mesh(shield,new T.SphereGeometry(.044,10,7),0xecc17e,0,.025,-.119);
  boss.scale.z=.59;
  let equipped;
  function render(renderer,aspect,held,gait,phase,work,wornShield){
    shield.visible=Boolean(wornShield);
    if(equipped!==held){
      equipped=held;
      for(const [name,node] of Object.entries(equipment))node.visible=name===held;
    }
    const narrow=Math.min(1,aspect/.83);
    const wave=Math.sin(phase)*gait;
    const swing=work?Math.sin(work.progress*Math.PI*(work.kind==='fishing'?1:3)):0;
    left.position.set(-.207*narrow,-.190+wave*.012,-.49);
    right.position.set(.204*narrow,-.174-wave*.012+swing*.044,-.48);
    left.rotation.set(wave*.045,0,-.04);
    right.rotation.set(-wave*.052-swing*.32,.02,.035+swing*.10);
    if(camera.aspect!==aspect){camera.aspect=aspect;camera.updateProjectionMatrix();}
    const previous=renderer.autoClear;
    renderer.autoClear=false;
    renderer.clearDepth();
    renderer.render(scene,camera);
    renderer.autoClear=previous;
  }
  return {render};
}
