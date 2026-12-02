import * as T from 'three';
import {skillNames,itemNames,sites,recipes,levelFor,levelStart,loadSkills,requirement,reward,recipeError,craft} from './valley-skills.mjs';

export function setupWork(stage,walk,player,active) {
  const ui=id=>document.getElementById(id);
  const state=loadSkills({getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value)});
  const action=ui('valley-action'),panel=ui('work-panel'),report=ui('work-report');
  let nearest,task,tick=0,messageTime=0;
  let mode='bag',heldKind='';
  const categoryNames={'':'Lege handen',mining:'Houweel',wood:'Bijl',fishing:'Hengel'};
  const categories=Object.keys(categoryNames);
  function equip(kind){
    heldKind=kind;
    ui('held-tool').textContent=categoryNames[kind];
  }
  ui('held-tool').onclick=()=>equip(categories[(categories.indexOf(heldKind)+1)%categories.length]);
  function equipped(){
    if(heldKind==='mining')return state.items.copperPick?'copperPick':state.items.pick?'pick':'basicPick';
    if(heldKind==='wood')return state.items.axe?'axe':'basicAxe';
    if(heldKind==='fishing')return state.items.rod?'rod':'basicRod';
    return '';
  }
  const geometry={
    log:new T.CylinderGeometry(.13,.21,.85,7),leaf:new T.IcosahedronGeometry(.42,0),
    rock:new T.IcosahedronGeometry(.39,0),board:new T.BoxGeometry(.78,.12,.43),
    leg:new T.BoxGeometry(.09,.55,.09),ripple:new T.TorusGeometry(.23,.015,5,20),
  };
  const materials=new Map();
  function piece(group,key,color,x,y,z) {
    if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color}));
    const mesh=new T.Mesh(geometry[key],materials.get(color));
    mesh.position.set(x,y,z);group.add(mesh);return mesh;
  }
  const stationColor={stone:0x9eaeab,copper:0xdc793c,silver:0xc2d5fa,gold:0xe9bd4c};
  for(const site of sites) {
    const post=new T.Group();
    post.name=site.name;
    const floor=walk.ground(site.x,site.z);
    const objectFloor=walk.ground(site.x+site.dx,site.z+site.dz);
    post.position.set(site.x+site.dx,site.id==='fish'?.03:Number.isFinite(objectFloor)&&Math.abs(objectFloor-floor)<.42?objectFloor:floor,site.z+site.dz);
    stage.add(post);
    const art=new T.Group();post.add(art);
    if(site.id==='bench'){
      piece(art,'board',0x96673b,0,.62,0);
      for(const x of [-.29,.29])for(const z of [-.15,.15])piece(art,'leg',0x654b36,x,.28,z);
      piece(art,'rock',0x52636a,.10,.74,0).scale.set(.39,.19,.38);
    }else if(site.id==='fish'){
      piece(art,'ripple',0x86e7ee,0,0,0).rotation.x=-Math.PI*.5;
    }else if(site.id==='wood'){
      piece(art,'log',0x795133,0,.40,0);
      piece(art,'leaf',0x4c9850,0,.83,0).scale.set(1.05,1.35,1.05);
    }else{
      piece(art,'rock',0x5e676a,0,.20,0).scale.set(1,.73,.85);
      piece(art,'rock',stationColor[site.id],.11,.36,.10).scale.set(.46,.39,.45);
    }
    const pin=piece(post,'rock',site.id==='bench'?0xf5c277:0x9ee8cb,0,1.24,0);
    pin.scale.setScalar(.23);
    pin.material=pin.material.clone();
    pin.material.emissive.setHex(site.id==='bench'?0xa8601f:0x298f7a);
    site.marker={post,pin,art,cooldown:0};
  }
  function announce(text){
    report.textContent=text;report.hidden=false;messageTime=3.5;
  }
  function save(){if(!state.save())announce('Opslaan is niet beschikbaar op dit toestel.')}
  function stop(message) {
    task=null;ui('work-progress').hidden=true;
    if(message)announce(message);
  }
  function close(){panel.hidden=true;return true;}
  function row(label,value){
    const wrapper=document.createElement('div');
    wrapper.className='work-row';
    const name=document.createElement('span'),count=document.createElement('strong');
    name.textContent=label;count.textContent=value;wrapper.append(name,count);
    return wrapper;
  }
  function renderPanel(){
    const body=ui('work-content');
    body.replaceChildren();
    ui('work-title').textContent={bag:'Rugzak',skills:'Vaardigheden',guide:'Op pad',craft:'Werkbank'}[mode];
    if(mode==='bag'){
      body.append(row('Basisgereedschap','Houweel · bijl · hengel'));
      for(const [item,quantity] of Object.entries(state.items))if(quantity)body.append(row(itemNames[item],quantity));
    }else if(mode==='skills'){
      for(const [skill,xp] of Object.entries(state.xp)){
        const level=levelFor(xp);
        body.append(row(skillNames[skill],'Niveau '+level+' · '+xp+' XP'));
        const bar=document.createElement('progress');bar.max=levelStart(level+1)-levelStart(level);
        bar.value=xp-levelStart(level);bar.setAttribute('aria-label',skillNames[skill]+' voortgang');body.append(bar);
      }
    }else if(mode==='guide'){
      body.append(
        row('Markteiland','Jonge boom, steenbrok en werkbank bij het plein'),
        row('Visvijver','Volg de borden naar de houten vissteiger'),
        row('Mijnterrassen','Koper op het koperterras, zilver en goud bij de hoge trap'),
        row('Aan de slag','Loop naar een ruitje en druk op de actieknop'),
      );
    }else{
      for(const recipe of recipes){
        const button=document.createElement('button');
        const why=recipeError(state,recipe);
        const cost=Object.entries(recipe.cost).map(([name,n])=>n+' '+itemNames[name].toLowerCase()).join(' · ');
        button.className='recipe';
        button.disabled=Boolean(why);
        const title=document.createElement('strong'),detail=document.createElement('small');
        title.textContent=itemNames[recipe.out];detail.textContent=cost+' — '+(why||recipe.text);
        button.append(title,detail);
        button.onclick=()=>{
          if(nearest?.id!=='bench'||!craft(state,recipe))return;
          announce(itemNames[recipe.out]+' gemaakt · +'+recipe.xp+' XP');
          save();renderPanel();
        };
        body.append(button);
      }
    }
  }
  function open(next){stop();mode=next;panel.hidden=false;renderPanel();}
  ui('bag').onclick=()=>open('bag');
  ui('work-close').onclick=close;
  ui('work-bag').onclick=()=>open('bag');
  ui('work-skills').onclick=()=>open('skills');
  ui('work-guide').onclick=()=>open('guide');
  ui('work-craft').onclick=()=>{
    if(nearest?.id==='bench')open('craft');
    else announce('Ga naar de werkbank bij het marktplein.');
  };
  function interact(){
    if(!active()||!panel.hidden||!nearest||task)return;
    const site=nearest;
    if(site.id==='bench'){open('craft');return;}
    const issue=requirement(state,site);
    if(issue){announce(issue);return;}
    if(site.marker.cooldown>0){announce('Deze plek herstelt even.');return;}
    const upgraded=site.skill==='wood'?state.items.axe:site.skill==='fishing'?state.items.rod:state.items.copperPick;
    const duration=upgraded?1.12:1.8;
    equip(site.skill);
    task={site,duration,time:0};
    ui('work-progress').value=0;
    ui('work-progress').hidden=false;
  }
  action.onclick=interact;
  return {
    modal:()=>!panel.hidden,close,cancel:()=>stop(),interact,equipped,
    actionPose:()=>task?{kind:task.site.skill,progress:task.time/task.duration}:null,
    update(dt,time) {
      tick+=dt;
      if(messageTime>0&&(messageTime-=dt)<=0)report.hidden=true;
      for(const site of sites) {
        const {post,pin,art}=site.marker;
        site.marker.cooldown=Math.max(0,site.marker.cooldown-dt);
        art.scale.setScalar(site.marker.cooldown>0?.6:1);
        pin.rotation.y=time*1.1;
        pin.position.y=1.24+Math.sin(time*2.7)*.09;
        post.visible=post.position.distanceToSquared(player.position)<680;
      }
      if(tick>.095||!nearest){
        tick=0;
        nearest=undefined;
        let best=1.83;
        for(const site of sites){
          const d=Math.hypot(player.position.x-site.x,player.position.z-site.z);
          if(d<best&&Math.abs(player.position.y-walk.ground(site.x,site.z))<.75){best=d;nearest=site;}
        }
        action.hidden=!nearest;
        if(nearest)action.textContent=task?'Bezig…':nearest.name;
        if(mode==='craft'&&!panel.hidden&&nearest?.id!=='bench')close();
      }
      if(!task)return;
      if(nearest!==task.site||Math.hypot(player.position.x-task.site.x,player.position.z-task.site.z)>1.94){
        stop('Actie gestopt.');return;
      }
      task.time+=dt;
      ui('work-progress').value=Math.min(1,task.time/task.duration);
      if(task.time>=task.duration){
        const {site}=task;
        const before=levelFor(state.xp[site.skill]);
        reward(state,site);
        const level=levelFor(state.xp[site.skill]);
        site.marker.cooldown=1.2;
        announce('+1 '+itemNames[site.item].toLowerCase()+' · +'+site.xp+' XP'+(level>before?' · Niveau '+level+'!':''));
        save();stop();
      }
    },
  };
}
