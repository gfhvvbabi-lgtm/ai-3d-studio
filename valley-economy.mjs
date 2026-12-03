export const goods={
  stone:4,wood:5,fish:8,cooked:18,copper:12,silver:21,gold:33,
  chicken:9,feather:4,hide:11,meat:12,wool:7,
  copperBar:29,silverBar:49,goldBar:74,leather:28,cord:15,roast:24,
  pick:28,axe:24,rod:24,copperPick:59,
  sword:94,shield:110,helmet:100,silverSword:202,goldHelm:259,fletched:38,
};
export const gear={
  sword:{slot:'hand',power:5},silverSword:{slot:'hand',power:9},
  shield:{slot:'offhand',guard:5},helmet:{slot:'head',guard:3},goldHelm:{slot:'head',guard:7},
};
const slots=['hand','offhand','head'];
const capacity=30;
const integer=(n,max,fallback=0)=>Number.isSafeInteger(n)&&n>=0?Math.min(n,max):fallback;
const valid=item=>Object.hasOwn(goods,item);
export function marketState(saved) {
  return {
    coins:integer(saved?.coins,100000000,20),
    stock:Object.fromEntries(Object.keys(goods).map(item=>[item,integer(saved?.stock?.[item],capacity,6)])),
    equipped:Object.fromEntries(slots.map(slot=>[slot,Object.hasOwn(gear,saved?.equipped?.[slot])&&gear[saved.equipped[slot]].slot===slot?saved.equipped[slot]:''])),
    record:integer(saved?.record,1000),
    sales:integer(saved?.sales,100000000),
  };
}
function unit(item,stock,side){
  const price=goods[item]*Math.max(.62,Math.min(1.38,1+(7-stock)*.048));
  return Math.max(1,side==='buy'?Math.ceil(price*1.22):Math.floor(price*.86));
}
export function quote(state,item,side,count){
  if(!valid(item)||!['buy','sell'].includes(side)||!Number.isSafeInteger(count)||count<1||count>10)return null;
  const stock=state.market.stock[item];
  const buy=side==='buy';
  if(count>(buy?stock:capacity-stock))return null;
  let total=0;
  for(let i=0;i<count;i++)total+=unit(item,stock+(buy?-i:i),side);
  return total;
}
export function trade(state,item,side,count) {
  const total=quote(state,item,side,count);
  if(total===null)return false;
  const m=state.market;
  if(side==='buy'){
    if(m.coins<total||state.items[item]+count>100000000)return false;
    m.coins-=total;m.stock[item]-=count;state.items[item]+=count;
  }else{
    if(state.items[item]<count||m.coins+total>100000000)return false;
    const slot=gear[item]?.slot;
    if(slot&&m.equipped[slot]===item&&state.items[item]===count)return false;
    state.items[item]-=count;m.stock[item]+=count;m.coins+=total;m.sales++;
  }
  return true;
}
export function replenish(state) {
  for(const item of Object.keys(goods)){
    const stock=state.market.stock[item];
    state.market.stock[item]+=Math.sign(6-stock);
  }
}
export function equipGear(state,item) {
  if(!Object.hasOwn(gear,item)||!state.items[item])return false;
  const slot=gear[item].slot;
  state.market.equipped[slot]=state.market.equipped[slot]===item?'':item;
  return true;
}
export function trainingScore(state){
  const {hand,offhand,head}=state.market.equipped;
  return 1+(gear[hand]?.power??0)+(gear[offhand]?.guard??0)+(gear[head]?.guard??0);
}
