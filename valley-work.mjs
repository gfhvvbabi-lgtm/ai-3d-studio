import * as T from 'three';
import { goods,gear,quote,trade,replenish,equipGear,trainingScore } from './valley-economy.mjs';
import {skillNames,itemNames,sites as valleySites,recipes,levelFor,levelStart,loadSkills,requirement,reward,recipeError,craft} from './valley-skills.mjs?v=munten1';

export function setupWork(stage,walk,player,active,sites=valleySites) {
  const ui=id=>document.getElementById(id);
  const state=loadSkills({getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value)});
  const action=ui('valley-action'),panel=ui('work-panel'),report=ui('work-report');
  let nearest,task,tick=0,messageTime=0;
  let mode='bag',heldKind='',marketClock=0,meal=0,tradeSide='sell',quantity=1;
  const stationMode={bench:'craft',forge:'forge',market:'market'};
  const refreshWallet=()=>{ui('wallet').textContent=state.market.coins+' munten';};
  refreshWallet();
  const categoryNames={'':'Lege handen',mining:'Houweel',wood:'Bijl',fishing:'Hengel',training:'Zwaard'};
  const categories=Object.keys(categoryNames);
  function equip(kind){
    heldKind=kind;
    ui('held-tool').textContent=categoryNames[kind];
  }
  ui('held-tool').onclick=()=>equip(categories[(categories.indexOf(heldKind)+1)%categories.length]);
  function equipped(){
    if(heldKind==='training'||!heldKind)return state.market.equipped.hand;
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
    if(stationMode[site.id]||['farm','chickens','train'].includes(site.id)){
      piece(art,'board',site.id==='forge'?0x655b63:site.id==='market'?0xb58a42:0x96673b,0,.62,0);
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
  function save(){refreshWallet();if(!state.save())announce('Opslaan is niet beschikbaar op dit toestel.')}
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
    ui('work-title').textContent={bag:'Rugzak',skills:'Vaardigheden',guide:'Op pad',craft:'Werkbank',market:'Handelaar',forge:'Smidse',gear:'Uitrusting'}[mode];
    if(mode==='bag'){
      body.append(row('Basisgereedschap','Houweel · bijl · hengel'));
      for(const [item,count] of Object.entries(state.items))if(count)body.append(row(itemNames[item],count));
      if(state.items.roast)button(body,'Eet gebraden maaltijd',()=>{
        state.items.roast--;meal=28;announce('Maaltijd gegeten · tijdelijk sneller lopen');save();renderPanel();
      });
    }else if(mode==='gear'){
      body.append(row('Oefenpoprecord',state.market.record+' punten'));
      const equippedKeys=Object.values(state.market.equipped);
      body.append(row('Gedragen',equippedKeys.filter(Boolean).map(key=>itemNames[key]).join(' · ')||'Geen'));
      body.append(row('Trainingsscore',trainingScore(state)+' punten per beurt'));
      for(const item of Object.keys(gear)){
        if(!state.items[item])continue;
        const worn=equippedKeys.includes(item);
        button(body,(worn?'Berg op: ':'Draag: ')+itemNames[item],()=>{
          if(equipGear(state,item)){equip('');save();renderPanel();}
        });
      }
    }else if(mode==='market'){
      renderMarket(body);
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
                row('Boerderij','Kippenren voor vlees en veren. Erf voor vacht, vlees en wol.'),
        row('Handelaar','Verkoop grondstoffen en maak waardevolle uitrusting voor meer munten.'),
        row('Smidse','Smelt erts tot baren. Smeed zwaarden, schilden en helmen.'),
        row('Oefenpop','Draag uitrusting om meer trainingspunten te halen.'),
      );
    }else{
      for(const recipe of recipes.filter(recipe=>(recipe.station??'bench')===(mode==='forge'?'forge':'bench'))){
        const button=document.createElement('button');
        const why=recipeError(state,recipe);
        const cost=Object.entries(recipe.cost).map(([name,n])=>n+' '+itemNames[name].toLowerCase()).join(' · ');
        button.className='recipe';
        button.disabled=Boolean(why);
        const title=document.createElement('strong'),detail=document.createElement('small');
        title.textContent=itemNames[recipe.out];detail.textContent=cost+' — '+(why||recipe.text);
        button.append(title,detail);
        button.onclick=()=>{
          if(nearest?.id!==(recipe.station??'bench')||!craft(state,recipe))return;
          announce(itemNames[recipe.out]+' gemaakt · +'+recipe.xp+' XP');
          save();renderPanel();
        };
        body.append(button);
      }
    }
  }
  function button(parent,label,activate){
    const control=document.createElement('button');
    control.type='button';control.textContent=label;control.onclick=activate;parent.append(control);
    return control;
  }
  function renderMarket(body){
    body.append(row('Portemonnee',state.market.coins+' munten'));
    const controls=document.createElement('div');
    controls.className='market-controls';
    for(const [side,label] of [['sell','Verkopen'],['buy','Kopen']]){
      button(controls,label,()=>{tradeSide=side;renderPanel();}).setAttribute('aria-pressed',String(tradeSide===side));
    }
    button(controls,'Aantal '+quantity,()=>{quantity=quantity===1?5:1;renderPanel();});
    body.append(controls);
    const list=Object.keys(goods).filter(item=>tradeSide==='buy'||state.items[item]);
    if(!list.length)body.append(row('Je rugzak is leeg','Verzamel iets om te verkopen'));
    for(const item of list){
      const available=tradeSide==='buy'?state.market.stock[item]:state.items[item];
      const count=Math.max(1,Math.min(quantity,available));
      const total=quote(state,item,tradeSide,count);
      const worn=Object.values(state.market.equipped).includes(item);
      const disabled=!available||total===null||(tradeSide==='buy'?total>state.market.coins:worn&&count===available);
      const control=button(body,itemNames[item]+' ×'+count+' · '+(total===null?(tradeSide==='buy'?'Uitverkocht':'Voorraad vol'):total+' munten')
        +' · '+(tradeSide==='buy'?'Voorraad '+available:worn?'Uitgerust':'In rugzak '+available),()=>{
        if(nearest?.id!=='market'||!trade(state,item,tradeSide,count))return;
        announce((tradeSide==='buy'?'Gekocht':'Verkocht')+' · '+count+' × '+itemNames[item]+' · '+total+' munten');
        save();renderPanel();
      });
      control.className='recipe';control.disabled=disabled;
    }
  }
  function open(next){stop();mode=next;panel.hidden=false;renderPanel();}
  ui('bag').onclick=()=>open('bag');
  ui('work-close').onclick=close;
  ui('work-bag').onclick=()=>open('bag');
  ui('work-skills').onclick=()=>open('skills');
  ui('work-guide').onclick=()=>open('guide');
  ui('work-gear').onclick=()=>open('gear');
  ui('work-market').onclick=()=>{
    if(nearest?.id==='market')open('market');else announce('Loop naar de handelaar bij het marktplein.');
  };
  ui('work-craft').onclick=()=>{
    if(nearest?.id==='bench')open('craft');
    else announce('Ga naar de werkbank bij het marktplein.');
  };
  function interact(){
    if(!active()||!panel.hidden||!nearest||task)return;
    const site=nearest;
    if(stationMode[site.id]){open(stationMode[site.id]);return;}
    const issue=requirement(state,site);
    if(issue){announce(issue);return;}
    if(site.marker.cooldown>0){announce('Deze plek herstelt even.');return;}
    const upgraded=site.skill==='wood'?state.items.axe:site.skill==='fishing'?state.items.rod:state.items.copperPick;
    const duration=upgraded?1.12:1.8;
    if(categories.includes(site.skill))equip(site.skill);
    task={site,duration,time:0};
    ui('work-progress').value=0;
    ui('work-progress').hidden=false;
  }
  action.onclick=interact;
  return {
    modal:()=>!panel.hidden,close,cancel:()=>stop(),interact,equipped,
    speedBonus:()=>meal>0?1.18:1,
    heldShield:()=>state.market.equipped.offhand,
    actionPose:()=>task?{kind:task.site.skill,progress:task.time/task.duration}:null,
    update(dt,time) {
      tick+=dt;meal=Math.max(0,meal-dt);
      marketClock+=dt;
      if(marketClock>=65){marketClock-=65;replenish(state);save();if(!panel.hidden&&mode==='market')renderPanel();}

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
        if(['craft','forge','market'].includes(mode)&&!panel.hidden&&stationMode[nearest?.id]!==mode)close();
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
        site.marker.cooldown=site.skill==='farm'?6:1.2;
        if(site.id==='train'){
          const score=trainingScore(state);
          state.market.record=Math.max(score,state.market.record);
          announce(score+' punten op de oefenpop · Record '+state.market.record+' · +'+site.xp+' XP');
          save();stop();return;
        }
        const harvest=[itemNames[site.item],...Object.entries(site.extra??{}).map(([item,n])=>n+' '+itemNames[item].toLowerCase())].join(' · ');
        announce('+ '+harvest+' · +'+site.xp+' XP'+(level>before?' · Niveau '+level+'!':''));
        save();stop();
      }
    },
  };
}
