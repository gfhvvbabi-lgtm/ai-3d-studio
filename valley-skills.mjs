export const skillNames={mining:'Mijnbouw',wood:'Houthakken',fishing:'Vissen',craft:'Ambacht',cooking:'Koken'};
export const itemNames={
  stone:'Steen',copper:'Kopererts',silver:'Zilvererts',gold:'Gouderts',wood:'Hout',fish:'Rauwe vis',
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
];
export const recipes=[
  {out:'pick',cost:{wood:2,stone:3},xp:24,text:'Nodig voor kopererts'},
  {out:'axe',cost:{wood:2,stone:2},xp:22,text:'Hak sneller'},
  {out:'rod',cost:{wood:3,stone:1},xp:22,text:'Vis sneller'},
  {out:'copperPick',cost:{wood:2,copper:3},xp:38,level:2,text:'Nodig voor zilver en goud'},
  {out:'cooked',cost:{fish:1,wood:1},xp:18,skill:'cooking',text:'Bereid je vangst'},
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
  return {
    items:clean(itemNames,saved?.items),xp:clean(skillNames,saved?.xp),
    save(){try{storage.setItem(storageKey,JSON.stringify({items:this.items,xp:this.xp}));return true;}catch{return false;}},
  };
}
export function requirement(state,site) {
  if(site.tool&&!state.items[site.tool])return 'Maak eerst een '+itemNames[site.tool].toLowerCase();
  if(site.level&&levelFor(state.xp[site.skill])<site.level)return 'Niveau '+site.level+' in '+skillNames[site.skill]+' nodig';
  return '';
}
export function reward(state,site) {
  state.items[site.item]++;
  state.xp[site.skill]+=site.xp;
}
export function recipeError(state,recipe) {
  if(recipe.out!=='cooked'&&state.items[recipe.out])return 'Al gemaakt';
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
