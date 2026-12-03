import { marketState } from './valley-economy.mjs';

export const skillNames={mining:'Mijnbouw',wood:'Houthakken',fishing:'Vissen',craft:'Ambacht',cooking:'Koken',farm:'Boerderij',smith:'Smeden',training:'Training'};
export const itemNames={
  stone:'Steen',copper:'Kopererts',silver:'Zilvererts',gold:'Gouderts',wood:'Hout',fish:'Rauwe vis',
  chicken:'Kippenvlees',feather:'Veren',hide:'Vacht',meat:'Rauw vlees',wool:'Wol',
  copperBar:'Koperbaar',silverBar:'Zilverbaar',goldBar:'Goudbaar',leather:'Leer',cord:'Wollen koord',
  roast:'Gebraden maaltijd',sword:'Koperen zwaard',shield:'Koperen schild',helmet:'Koperen helm',
  silverSword:'Zilveren zwaard',goldHelm:'Gouden helm',fletched:'Veerbundel',
  cooked:'Gebakken vis',pick:'Stenen houweel',axe:'Stenen bijl',rod:'Versterkte hengel',copperPick:'Koperen houweel',
};
export const sites=[
  {id:'wood',name:'Houthakken',skill:'wood',item:'wood',x:-2.2,z:5.7,dx:-.85,dz:-.18, xp:14},
  {id:'stone',name:'Steen mijnen',skill:'mining',item:'stone',x:2.1,z:9.1,dx:.88,dz:.2,xp:14},
  {id:'bench',name:'Werkbank',x:1.75,z:4.7,dx:.96,dz:.32},
  {id:'fish',name:'Vissen',skill:'fishing',item:'fish',x:37,z:-5.1,dx:0,dz:.96,xp:16},
  {id:'copper',name:'Koper mijnen',skill:'mining',item:'copper',x:-60.5,z:-40,dx:-.88,dz:-.35,xp:24,level:2,tool:'pick'},
  {id:'silver',name:'Zilver mijnen',skill:'mining',item:'silver',x:-31,z:-48.3,dx:-.75,dz:-.52,xp:34,level:3,tool:'copperPick'},
  {id:'gold',name:'Goud mijnen',skill:'mining',item:'gold',x:-29.4,z:-46.8,dx:1.0,dz:-.36,xp:44,level:4,tool:'copperPick'},
  {id:'market',name:'Handelaar',x:-8.15,z:8.3,dx:-.85,dz:.15},
  {id:'forge',name:'Smidse',x:10,z:-5.2,dx:.65,dz:-.45},
  {id:'chickens',name:'Kippenvoorraad ophalen',skill:'farm',item:'chicken',extra:{feather:2},x:-32,z:41.15,dx:.65,dz:-.65,xp:17},
  {id:'farm',name:'Boerderijvoorraad ophalen',skill:'farm',item:'hide',extra:{meat:1,wool:1},x:-44,z:24,dx:-.43,dz:.55,xp:19},
  {id:'train',name:'Oefenpop testen',skill:'training',item:'',x:-12.45,z:8.65,dx:-.68,dz:.45,xp:7},
];
export const recipes=[
  {out:'pick',cost:{wood:2,stone:3},xp:24,text:'Nodig voor kopererts'},
  {out:'axe',cost:{wood:2,stone:2},xp:22,text:'Hak sneller'},
  {out:'rod',cost:{wood:3,stone:1},xp:22,text:'Vis sneller'},
  {out:'copperPick',cost:{wood:2,copper:3},xp:38,level:2,text:'Nodig voor zilver en goud'},
  {out:'cooked',cost:{fish:1,wood:1},xp:18,skill:'cooking',text:'Bereid je vangst'},
  {out:'leather',cost:{hide:2},xp:24,batch:true,text:'Materiaal voor uitrusting'},
  {out:'cord',cost:{wool:2},xp:17,batch:true,text:'Bindmateriaal voor zilverwerk'},
  {out:'fletched',cost:{feather:4,wood:1},xp:20,batch:true,text:'Ambachtswaar voor de handelaar'},
  {out:'roast',cost:{chicken:1,meat:1,wood:1},xp:28,skill:'cooking',batch:true,text:'Geeft tijdelijk extra loopsnelheid'},
  {out:'copperBar',cost:{copper:2,wood:1},xp:16,skill:'smith',station:'forge',batch:true,text:'Basis voor koperwerk'},
  {out:'silverBar',cost:{silver:2,wood:1},xp:23,skill:'smith',station:'forge',batch:true,text:'Basis voor zilverwerk'},
  {out:'goldBar',cost:{gold:2,wood:1},xp:31,skill:'smith',station:'forge',batch:true,text:'Basis voor goudwerk'},
  {out:'sword',cost:{copperBar:2,wood:1,leather:1},xp:29,skill:'smith',station:'forge',batch:true,text:'+5 kracht op de oefenpop'},
  {out:'shield',cost:{copperBar:2,wood:2,leather:1},xp:29,skill:'smith',station:'forge',batch:true,text:'+5 verdediging op de oefenpop'},
  {out:'helmet',cost:{copperBar:2,leather:1},xp:27,skill:'smith',station:'forge',batch:true,text:'+3 verdediging op de oefenpop'},
  {out:'silverSword',cost:{silverBar:3,leather:1,cord:1},xp:48,skill:'smith',station:'forge',batch:true,text:'+9 kracht op de oefenpop'},
  {out:'goldHelm',cost:{goldBar:3,leather:1,feather:2},xp:57,skill:'smith',station:'forge',batch:true,text:'+7 verdediging op de oefenpop'},
];
const storageKey='vallei.skills.v1';
export const levelFor=xp=>1+Math.floor(Math.sqrt(Math.max(0,xp)/40));
export const levelStart=level=>40*(level-1)**2;

export function loadSkills(storage) {
  let saved;
  try {saved=JSON.parse(storage.getItem(storageKey));} catch {}
  const clean=(list,data)=>Object.fromEntries(Object.keys(list).map(key=>{
    const value=data?.[key];
    return [key,Number.isSafeInteger(value)&&value>=0?Math.min(value,100000000):0];
  }));
  const items=clean(itemNames,saved?.items), market=marketState(saved?.market);
  for(const slot of Object.keys(market.equipped))if(!items[market.equipped[slot]])market.equipped[slot]='';
  return {
    items,xp:clean(skillNames,saved?.xp),market,
    save(){try{storage.setItem(storageKey,JSON.stringify({items:this.items,xp:this.xp,market:this.market}));return true;}catch{return false;}},
  };
}
export function requirement(state,site) {
  if(site.tool&&!state.items[site.tool])return 'Maak eerst een '+itemNames[site.tool].toLowerCase();
  if(site.level&&levelFor(state.xp[site.skill])<site.level)return 'Niveau '+site.level+' in '+skillNames[site.skill]+' nodig';
  return '';
}
export function reward(state,site) {
  if(site.item)state.items[site.item]++;
  for(const [item,count] of Object.entries(site.extra??{}))state.items[item]+=count;
  state.xp[site.skill]+=site.xp;
}
export function recipeError(state,recipe) {
  if(!recipe.batch&&recipe.out!=='cooked'&&state.items[recipe.out])return 'Al gemaakt';
  if(recipe.level&&levelFor(state.xp.craft)<recipe.level)return 'Ambacht niveau '+recipe.level+' nodig';
  if(Object.entries(recipe.cost).some(([item,n])=>state.items[item]<n))return 'Onvoldoende materialen';
  return '';
}
export function craft(state,recipe) {
  if(recipeError(state,recipe))return false;
  for(const [item,n] of Object.entries(recipe.cost))state.items[item]-=n;
  state.items[recipe.out]++;
  state.xp[recipe.skill??'craft']+=recipe.xp;
  return true;
}
