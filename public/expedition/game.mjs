import {clamp,dist,expeditionLevels,lootItems,worldAt} from './world.mjs';

export const slots=5,bagSlots=5,ammoStacks=15;
const maxLevel=expeditionLevels.length-1;
const bounded=(value,min,max,fallback)=>Number.isFinite(value)?clamp(value,min,max):fallback;
const characterStates=['human','entity','dead','escaped'];
const statusNames={human:'探索中',entity:'変異中',dead:'観戦中',escaped:'脱出成功'};
const emptyInventory=()=>Array(slots+bagSlots).fill(null);
const useTime={water:1550,tin:1850,battery:940,reload:1550,bite:890};
function gesture(p,kind,now){
 p.gesture={kind,at:now,until:now+useTime[kind]};
 p.nextUse=p.gesture.until;return p.gesture.until;
}
const key=(level,id)=>level+':'+id;
export const playerStateText=status=>statusNames[status];

function readInventory(data){
 const items=emptyInventory();
 if(Array.isArray(data))for(let i=0;i<items.length;i++){
   const item=data[i],type=item?.type;
   if(Object.hasOwn(lootItems,type)&&type!=='shell'&&!items.some(item=>item?.type===type))items[i]={type,...type==='shotgun'?{loaded:Math.floor(bounded(item.loaded,0,5,0))}:{}};
 }
 return items;
}

export function checkpoint(p){
 const {level,x,z,yaw,items,ammo,health,hunger,thirst,infection,status,selected,entitySeconds,tour,charge}=p;
 return {version:1,level,x,z,yaw,items:items.map(item=>item&&{...item}),ammo,health,hunger,thirst,infection,status,selected,entitySeconds,tour,charge};
}

export function newPlayer(id,name,save,spawn){
 const resumed=save?.version===1&&Number.isInteger(save.level)&&save.level>=0&&save.level<=maxLevel;
 const input=resumed?save:{},level=resumed?input.level:spawn?.level??0,world=worldAt(level);
 const position=resumed?input:spawn||world.entry;
 const point=Number.isFinite(position.x)&&Number.isFinite(position.z)&&world.safe(position.x,position.z)?position:world.entry;
 const items=readInventory(input.items);
 if(!resumed)items[0]={type:'flashlight'};
 const status=characterStates.includes(input.status)?input.status:'human';
 return {
   id,name,level,x:point.x,z:point.z,yaw:bounded(input.yaw,-Math.PI*2,Math.PI*2,0),pitch:0,
   items,ammo:Math.floor(bounded(input.ammo,0,ammoStacks*lootItems.shell.stack,0)),
   health:bounded(input.health,0,100,100),hunger:bounded(input.hunger,0,100,100),thirst:bounded(input.thirst,0,100,100),
   infection:bounded(input.infection,0,100,0),status,selected:Math.floor(bounded(input.selected,0,4,0)),
   entitySeconds:bounded(input.entitySeconds,0,86400,status==='entity'?40:0),
   tour:typeof input.tour==='string'?input.tour.slice(0,45):undefined,
   charge:bounded(input.charge,0,100,100),
   nextUse:0,nextHit:0,input:{x:0,z:0},lastInput:0,reloadAt:0,light:true,noticed:0
 };
}

export function newRun(code){
 return {code,players:new Map(),claimed:new Set(),corpses:new Map(),marks:new Map(),entities:new Map(),updated:Date.now()};
}
export function arrival(run){
 const buddy=[...run.players.values()].find(player=>player.status==='human');
 if(!buddy)return null;
 const world=worldAt(buddy.level);
 for(const radius of [1.65,2.5,3.4,4.4]){
   for(let side=0;side<12;side++){
     const angle=side*Math.PI/6,point={x:buddy.x+Math.cos(angle)*radius,z:buddy.z+Math.sin(angle)*radius};
     if(world.safe(point.x,point.z,.55)&&world.visible(buddy,point)&&![...run.entities.values()].some(e=>e.level===buddy.level&&e.health>0&&dist(e,point)<4)&&
        ![...run.players.values()].some(p=>p.level===buddy.level&&dist(p,point)<.75))return {...point,level:buddy.level};
   }
 }
 return {x:buddy.x,z:buddy.z,level:buddy.level};
}

function bodyAt(run,p){
 const id='p:'+p.id;
 run.corpses.set(id,{id,level:p.level,x:p.x,z:p.z});
}
function die(run,p){
 if(p.status!=='entity')bodyAt(run,p);
 p.status='dead';p.health=0;p.entitySeconds=0;p.reloadAt=0;p.gesture=null;p.consuming=null;p.pendingBite=null;
}
const emptySlot=p=>p.items.indexOf(null);

function collect(p,type){
 if(type==='shell'){
   if(p.ammo>=ammoStacks*lootItems.shell.stack)return false;
   p.ammo=Math.min(ammoStacks*lootItems.shell.stack,p.ammo+lootItems.shell.stack);
 }else{
   if(p.items.some(item=>item?.type===type))return false;
   const index=emptySlot(p);if(index===-1)return false;
   p.items[index]={type,...type==='shotgun'?{loaded:0}:{}};
 }
 return true;
}

function transfer(p,level){
 const world=worldAt(level);
 Object.assign(p,{level,...world.entry,input:{x:0,z:0},reloadAt:0});
}

function aiming(p,target,minimum){
 const length=dist(p,target);
 return length<.25||((target.x-p.x)*Math.sin(p.yaw)+(target.z-p.z)*Math.cos(p.yaw))/length>=minimum;
}
function rayTarget(run,p,range,minimum,other){
 const world=worldAt(p.level);
 const list=[...run.entities.values(),...run.players.values()].filter(target=>other(target)&&target!==p&&target.level===p.level&&dist(p,target)<=range&&aiming(p,target,minimum)&&world.visible(p,target));
 list.sort((a,b)=>dist(p,a)-dist(p,b));
 return list[0];
}

export function command(run,p,data,now=Date.now()){
 if(!data||typeof data.type!=='string')return;
 if(data.type==='move'){
   if(!Number.isFinite(data.x)||!Number.isFinite(data.z)||Math.hypot(data.x,data.z)>1.02)return;
   if(Number.isFinite(data.yaw))p.yaw=Math.atan2(Math.sin(data.yaw),Math.cos(data.yaw));
   if(Number.isFinite(data.pitch))p.pitch=clamp(data.pitch,-1.48,1.48);
   p.input={x:data.x,z:data.z,sprint:data.sprint===true};p.lastInput=now;return;
 }
 if(!['human','entity'].includes(p.status))return '観戦中は操作できません';
 const world=worldAt(p.level);
 if(p.gesture?.until>now&&['select','swap','reload','use'].includes(data.type))return;
 if(data.type==='select'&&Number.isInteger(data.slot)&&data.slot>=0&&data.slot<slots){if(p.selected!==data.slot)p.reloadAt=0;p.selected=data.slot;return;}
 if(data.type==='swap'&&p.status==='human'){
   const {from,to}=data;
   if(![from,to].every(index=>Number.isInteger(index)&&index>=0&&index<slots+bagSlots))return;
   if(p.selected===from||p.selected===to)p.reloadAt=0;
   [p.items[from],p.items[to]]=[p.items[to],p.items[from]];return;
 }
 if(data.type==='interact'){
   if(dist(p,world.exit)<2.7&&p.status==='human'){
     if(p.level===maxLevel)p.status='escaped';else transfer(p,p.level+1);
     return;
   }
   if(dist(p,world.floorBreach)<2.2&&p.level<maxLevel){
     transfer(p,Math.min(maxLevel,p.level+(p.level===2?5:1)));
     return;
   }
   if(dist(p,world.wallBreach)<1.8){
     Object.assign(p,world.wallBreach.to);return;
   }
   if(p.status!=='human')return;
   const item=world.loot.find(item=>dist(p,item)<2.5&&!run.claimed.has(key(p.level,item.id))&&world.visible(p,item));
   if(!item)return;
   if(item.type!=='shell'&&p.items.some(held=>held?.type===item.type))return '同じアイテムを所持しています';
   if(!collect(p,item.type))return item.type==='shell'?'弾薬欄が満杯です':'アイテム欄が満杯です';
   run.claimed.add(key(p.level,item.id));return lootItems[item.type].name+'を拾った';
 }
 if(data.type==='reload'&&p.status==='human'&&p.items[p.selected]?.type==='shotgun'&&!p.reloadAt){
   if(p.ammo&&p.items[p.selected].loaded<5)p.reloadAt=gesture(p,'reload',now);
   return;
 }
 if(data.type!=='use'||now<p.nextUse)return;
 if(Number.isFinite(data.yaw))p.yaw=Math.atan2(Math.sin(data.yaw),Math.cos(data.yaw));
 if(p.status==='entity'){
   const target=rayTarget(run,p,2.7,.56,q=>q.status==='human');
   if(!target)return;
   const until=gesture(p,'bite',now);
   p.pendingBite={id:target.id,at:until};
   target.grab={by:p.id,at:now,until};
   return;
 }
 const item=p.items[p.selected];if(!item)return;
 if(item.type==='shotgun'){
   if(p.reloadAt)return;
   p.nextUse=now+840;
   if(!item.loaded)return '弾切れ　Rでリロード';
   item.loaded--;p.firedAt=now;
   const target=rayTarget(run,p,18,.94,q=>q.kind==='npc'||q.status==='entity');
   if(target){
     target.health-=dist(p,target)<6?85:42;target.hitAt=now;
     if(target.health<=0){if(target.kind==='npc'){target.deadUntil=now+50000;}else die(run,target);}
   }
   // Other entities nearby hear the discharge even around a corner.
   for(const entity of run.entities.values())if(entity.level===p.level&&dist(entity,p)<34)entity.alert={x:p.x,z:p.z,until:now+4500};
   return;
 }
 p.nextUse=now+350;
 if(['water','tin','battery'].includes(item.type)){
   if(item.type==='battery'&&p.charge>=100)return '電池は満充電です';
   p.consuming={type:item.type,index:p.selected,at:gesture(p,item.type,now)};
   return;
 }
 if(item.type==='flashlight'){p.light=!p.light;return;}
 if(item.type==='marker'){
   if(run.marks.size>=120)run.marks.delete(run.marks.keys().next().value);
   const id=p.id+':'+now;
   run.marks.set(id,{id,level:p.level,x:p.x,z:p.z,yaw:p.yaw});p.items[p.selected]=null;return '目印を残した';
 }
}

// Route the NPC through doors when its target is on the other side of a wall.
function route(world,a,target){
 const start=world.cellAt(a.x,a.z),goal=world.cellAt(target.x,target.z);
 if(start.i===goal.i&&start.j===goal.j)return target;
 const seen=new Set([start.i+':'+start.j]),queue=[[start.i,start.j,null]];
 for(let n=0;n<queue.length&&n<90;n++){
   const [i,j,first]=queue[n];
   for(const [x,z] of world.neighbors(i,j)){
     const id=x+':'+z;
     if(!world.open(i,j,x,z)||seen.has(id))continue;
     const edge=first||[x,z];seen.add(id);
     if(x===goal.i&&z===goal.j){
       const origin=world.center(start.i,start.j),door=world.center(...edge);
       if(Math.abs(origin.x-door.x)>.01){
         if(Math.abs(a.z-origin.z)>.20)return {x:a.x,z:origin.z};
         return {x:door.x,z:origin.z};
       }
       if(Math.abs(a.x-origin.x)>.20)return {x:origin.x,z:a.z};
       return {x:origin.x,z:door.z};
     }
     queue.push([x,z,edge]);
   }
 }
 return world.center(start.i,start.j);
}

export function step(run,now,dt){
 run.updated=now;
 const humans=[...run.players.values()].filter(p=>p.status==='human');
 for(const p of run.players.values()){
   const world=worldAt(p.level);
   if(p.status==='entity'){
     if(p.pendingBite&&now>=p.pendingBite.at){
       const target=run.players.get(p.pendingBite.id);
       if(target?.status==='human'&&target.level===p.level&&target.grab?.by===p.id&&dist(target,p)<3.35){
         target.caughtAt=now;die(run,target);p.entitySeconds+=35;p.fedAt=now;
       }
       p.pendingBite=null;
     }
     p.entitySeconds-=dt;
     if(p.entitySeconds<=0){die(run,p);continue;}
   }
   if(p.status==='escaped')continue;
   if(now-p.lastInput<=550&&!(p.grab?.until>now)&&!(p.pendingBite?.at>now)){
     const sprint=p.input.sprint&&p.hunger>12&&p.thirst>12;
     const speed=p.status==='dead'?8:p.status==='entity'?5.3:sprint?6.1:3.65;
     world.move(p,p.input.x*speed*dt,p.input.z*speed*dt);
     if(p.status!=='dead'&&Math.hypot(p.input.x,p.input.z)>.15){
       const breach=world.floorBreach;
       if(dist(p,breach)<.69&&p.level<maxLevel){
         transfer(p,Math.min(maxLevel,p.level+(p.level===2?5:1)));continue;
       }
       const wall=world.wallBreach;
       if(dist(p,wall)<.82&&aiming(p,wall.to,.78)){
         Object.assign(p,wall.to);continue;
       }
     }
   }
   if(p.status!=='human')continue;
   if(p.light&&p.items.some(i=>i?.type==='flashlight'))p.charge=Math.max(0,p.charge-dt*.067);
   if(p.consuming&&now>=p.consuming.at){
     const {type,index}=p.consuming;
     if(p.items[index]?.type===type){
       if(type==='water'){p.thirst=clamp(p.thirst+47,0,100);p.infection=Math.max(0,p.infection-39);}
       if(type==='tin')p.hunger=clamp(p.hunger+53,0,100);
       if(type==='battery')p.charge=100;
       p.items[index]=null;
     }
     p.consuming=null;
   }
   if(p.reloadAt&&now>=p.reloadAt){
     const item=p.items[p.selected];
     if(item?.type==='shotgun'){const count=Math.min(5-item.loaded,p.ammo);item.loaded+=count;p.ammo-=count;}
     p.reloadAt=0;
   }
   p.hunger=Math.max(0,p.hunger-dt*.045);
   p.thirst=Math.max(0,p.thirst-dt*(p.input.sprint?.13:.075));
   if(p.hunger===0||p.thirst===0){p.health-=dt*.76;if(p.health<=0){die(run,p);continue;}}
   const hostile=[...run.players.values(),...run.entities.values()].some(q=>q.level===p.level&&(q.kind==='npc'?q.health>0:q.status==='entity')&&dist(q,p)<9&&world.visible(q,p));
   const corpses=world.bodies.some(body=>dist(body,p)<4.2)||[...run.corpses.values()].some(body=>body.level===p.level&&dist(body,p)<4.2);
   const area=world.hazards.some(zone=>dist(zone,p)<4.8)||p.level===6||p.level===8;
   p.infection=clamp(p.infection+dt*((hostile?1.95:0)+(corpses?1.35:0)+(area?.34:0)),0,100);
   if(p.infection>=100){p.status='entity';p.entitySeconds=40;p.health=100;p.reloadAt=0;}
 }
 for(const p of humans){
   const world=worldAt(p.level);
   for(const nest of world.nests){
     if(dist(p,nest)>40)continue;
     const id=key(p.level,nest.id);
     if(!run.entities.has(id))run.entities.set(id,{...nest,id,kind:'npc',variant:(nest.id+p.level)%3,level:p.level,health:100,yaw:0,home:nest,seenAt:now});
   }
 }
 for(const [id,e] of run.entities){
   if(e.deadUntil){
     if(e.deadUntil<=now)run.entities.delete(id);
     continue;
   }
   const world=worldAt(e.level);
   const near=humans.filter(p=>p.status==='human'&&p.level===e.level&&dist(p,e)<35).sort((a,b)=>dist(a,e)-dist(b,e));
   if(near.length)e.seenAt=now;
   else if(now-e.seenAt>18000){run.entities.delete(id);continue;}
   const patrol=e.alert?.until>now?e.alert:{x:e.home.x+Math.sin(now*.00029+e.home.id)*4.2,z:e.home.z+Math.cos(now*.00031+e.home.id)*4.2};
   const target=near[0]||patrol;
   const visible=world.visible(e,target);
   if(!visible&&now>=(e.routeAt||0)){e.route=route(world,e,target);e.routeAt=now+210;}
   const goal=visible?target:e.route;
   if(goal){
     const d=dist(e,goal);
     if(d>.9){
       e.yaw=Math.atan2(goal.x-e.x,goal.z-e.z);
       const speed=e.attack?.hit>now?.57:near.length?[2.85,2.14,3.36][e.variant]:1.1;
       world.move(e,Math.sin(e.yaw)*speed*dt,Math.cos(e.yaw)*speed*dt);
     }
   }
   if(e.attack&&now>=e.attack.hit){
     const victim=run.players.get(e.attack.target);
     if(victim?.status==='human'&&victim.level===e.level&&dist(e,victim)<2.5&&world.visible(e,victim)){
       victim.health-=e.variant===1?28:22;victim.infection=Math.min(100,victim.infection+7);victim.hitAt=now;
       if(victim.health<=0){victim.caughtAt=now;die(run,victim);}
     }
     e.attack=null;
   }
   if(near[0]&&dist(e,near[0])<1.85&&visible&&now>=(e.nextHit||0)){
     const p=near[0],duration=p.health<=28?useTime.bite:540;
     e.nextHit=now+1570;e.attack={target:p.id,hit:now+duration*.78};
     e.gesture={kind:p.health<=28?'bite':'swipe',at:now,until:now+duration};
     if(p.health<=(e.variant===1?28:22))p.grab={by:e.id,at:now,until:now+duration};
   }
 }
}

export function view(run,p,now){
 const level=p.level,world=worldAt(level);
 const near=q=>q.level===level&&dist(p,q)<78;
 const actor=q=>({id:q.id,name:q.name,x:q.x,z:q.z,yaw:q.yaw,status:q.status,kind:q.kind,variant:q.variant,gesture:q.gesture,grab:q.grab,hitAt:q.hitAt,light:q.light});
 return {
   now,code:run.code,me:{...checkpoint(p),id:p.id,light:p.light,reloadAt:p.reloadAt,firedAt:p.firedAt,hitAt:p.hitAt,gesture:p.gesture,grab:p.grab,caughtAt:p.caughtAt,fedAt:p.fedAt},
   players:[...run.players.values()].filter(q=>q!==p&&near(q)&&q.status!=='escaped'&&q.status!=='dead').map(actor),
   entities:[...run.entities.values()].filter(q=>q.health>0&&near(q)).map(actor),
   loot:world.loot.filter(item=>dist(p,item)<58&&!run.claimed.has(key(level,item.id))),
   bodies:[...run.corpses.values()].filter(near),
   marks:[...run.marks.values()].filter(near),
   roster:[...run.players.values()].map(q=>({name:q.name,level:q.level,status:q.status}))
 };
}
