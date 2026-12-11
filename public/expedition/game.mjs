import {ammoTypes,weapons} from './features.mjs';
import {clamp,dist,expeditionLevels,lootItems,worldAt} from './world.mjs';

export const slots=5,bagSlots=5,ammoStacks=15;
const maxLevel=expeditionLevels.length-1;
const respawnDelay=3500;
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
   if(Object.hasOwn(lootItems,type)&&!ammoTypes[type]&&!items.some(item=>item?.type===type))items[i]={type,...weapons[type]?.ammo?{loaded:Math.floor(bounded(item.loaded,0,weapons[type].capacity,0))}:{}};
 }
 return items;
}

export function checkpoint(p){
 const {level,x,z,yaw,items,ammo,health,hunger,thirst,infection,status,selected,entitySeconds,tour,charge,reserve,respawnAt}=p;
 return {version:1,level,x,z,yaw,items:items.map(item=>item&&{...item}),ammo,health,hunger,thirst,infection,status,selected,entitySeconds,tour,charge,respawnAt,reserve:{...reserve}};
}

export function newPlayer(id,name,save,spawn){
 const resumed=save?.version===1&&Number.isInteger(save.level)&&save.level>=0&&save.level<=maxLevel;
 const input=resumed?save:{},level=resumed?input.level:spawn?.level??0,world=worldAt(level);
 const position=resumed?input:spawn||world.entry;
 const valid=Number.isFinite(position.x)&&Number.isFinite(position.z);
 let point=valid&&world.safe(position.x,position.z)?position:world.entry;
 if(point===world.entry&&valid&&resumed){
   const {i,j}=world.cellAt(position.x,position.z);
   if(i>=0&&j>=0&&i<world.size&&j<world.size){
     // An old checkpoint can land inside a new jamb. Keep it in the same room.
     const center=world.center(i,j);
     if(world.safe(center.x,center.z))point=center;
   }
 }
 const items=readInventory(input.items);
 if(!resumed)items[0]={type:'flashlight'};
 const status=characterStates.includes(input.status)?input.status:'human';
 return {
   id,name,level,x:point.x,z:point.z,yaw:bounded(input.yaw,-Math.PI*2,Math.PI*2,0),pitch:0,
   items,ammo:Math.floor(bounded(input.ammo,0,ammoStacks*lootItems.shell.stack,0)),
   reserve:{pistolAmmo:Math.floor(bounded(input.reserve?.pistolAmmo,0,360,0)),rifleAmmo:Math.floor(bounded(input.reserve?.rifleAmmo,0,360,0))},
   health:bounded(input.health,0,100,100),hunger:bounded(input.hunger,0,100,100),thirst:bounded(input.thirst,0,100,100),
   infection:bounded(input.infection,0,100,0),status,selected:Math.floor(bounded(input.selected,0,4,0)),
   entitySeconds:bounded(input.entitySeconds,0,86400,status==='entity'?40:0),
   tour:typeof input.tour==='string'?input.tour.slice(0,45):undefined,
   charge:bounded(input.charge,0,100,100),
   respawnAt:status==='dead'?bounded(input.respawnAt,0,Date.now()+respawnDelay,0):undefined,
   nextUse:0,nextHit:0,input:{x:0,z:0},lastInput:0,reloadAt:0,light:true,noticed:0
 };
}

export function newRun(code){
 return {code,players:new Map(),claimed:new Set(),corpses:new Map(),marks:new Map(),entities:new Map(),switches:new Set(),splashes:new Map(),deaths:0,updated:Date.now()};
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

function die(run,p,now){
 const id='p:'+(++run.deaths)+':'+p.id;
 run.corpses.set(id,{id,level:p.level,x:p.x,z:p.z,name:p.name,yaw:p.yaw,pose:0,hitZone:p.hitZone,hitSide:p.hitSide,items:['shell']});
 Object.assign(p,{status:'dead',health:0,entitySeconds:0,reloadAt:0,gesture:null,
   consuming:null,pendingBite:null,gate:null,respawnAt:now+respawnDelay});
}

function respawn(run,p){
 const level=0,world=worldAt(level);
 const threats=[...run.entities.values(),...run.players.values()].filter(q=>q.level===level&&(q.health>0&&q.kind==='npc'||q.status==='entity'));
 const excluded=[...world.features,world.floorBreach,world.wallBreach,...world.hazards,...world.bodies,...world.nests,...run.corpses.values()].filter(q=>q.level===undefined||q.level===level);
 let point=world.entry;
 for(let attempt=0;attempt<90;attempt++){
   const {size,tile}=world;
   const candidate={x:Math.random()*size*tile,z:Math.random()*size*tile};
   if(!world.safe(candidate.x,candidate.z,.65)||dist(candidate,world.exit)<4||
      excluded.some(q=>dist(candidate,q)<5)||threats.some(q=>dist(candidate,q)<14))continue;
   point=candidate;break;
 }
 Object.assign(p,{level,...point,yaw:Math.random()*Math.PI*2-Math.PI,pitch:0,status:'human',
   health:100,hunger:100,thirst:100,infection:0,entitySeconds:0,nextUse:0,
   input:{x:0,z:0},lastInput:0,grab:null,caughtAt:0,fedAt:0,hitAt:0,
   soiledAt:0,slideDeath:null,ride:null,respawnAt:undefined});
}
const emptySlot=p=>p.items.indexOf(null);

function rounds(p,type){return type==='shell'?p.ammo:p.reserve[type];}
function setRounds(p,type,value){if(type==='shell')p.ammo=value;else p.reserve[type]=value;}
function collect(p,type){
 if(ammoTypes[type]){
   const {stack}=ammoTypes[type],occupied=Object.entries(ammoTypes).filter(([key])=>key!==type).reduce((sum,[key,data])=>sum+Math.ceil(rounds(p,key)/data.stack),0);
   const limit=Math.max(0,ammoStacks-occupied)*stack,current=rounds(p,type);
   if(current>=limit)return false;
   setRounds(p,type,Math.min(limit,current+stack*(type==='shell'?2:1)));
 }else{
   if(p.items.some(item=>item?.type===type))return false;
   const index=emptySlot(p);if(index===-1)return false;
   p.items[index]={type,...weapons[type]?.ammo?{loaded:weapons[type].capacity}:{}};
 }
 return true;
}

export function grantItem(player,type,quantity=1){
 if(!Object.hasOwn(lootItems,type)||!Number.isInteger(quantity)||quantity<1||quantity>15||player.status!=='human')return 0;
 let granted=0;
 while(granted<quantity&&collect(player,type))granted++;
 return granted;
}

function inspectBody(run,p,world){
 const body=[...run.corpses.values(),...world.bodies].find(q=>(q.level??p.level)===p.level&&dist(p,q)<2.65&&aiming(p,q,.30));
 if(!body)return;
 const record=run.corpses.get(body.id);
 const items=record?.items||body.items;
 if(!items)return;
 const index=items.findIndex((type,i)=>type&&!run.claimed.has(key(p.level,body.id+':'+i))&&collect(p,type));
 if(index<0)return (body.name?body.name+'の死体':'放浪者の死体')+' · 取れる物資はありません';
 run.claimed.add(key(p.level,body.id+':'+index));
 const found=lootItems[items[index]].name;
 if(record)record.items[index]=null;
 return (body.name?body.name+'の死体':'放浪者の死体')+'から'+found+'を回収';
}

function activate(run,p,feature,now){
 const id=key(p.level,feature.name),off=run.switches.has(id);
 const {kind,value}=feature;
 if(kind==='portal'||kind==='wall'||kind==='drop'){if(value==='escape')p.status='escaped';else transfer(p,value);return;}
 if(kind==='switch'){
   const linked=key(p.level,value);
   if(run.switches.has(linked))run.switches.delete(linked);else run.switches.add(linked);
   return value+'の状態を切り替えた';
 }
 if(kind==='stash'){
   if(run.claimed.has(id))return '回収済みです';
   if(collect(p,value)){run.claimed.add(id);return lootItems[value].name+'を回収';}
   return '持ち物を確認してください';
 }
 if(kind==='slide'){
   p.ride={at:now,until:now+2900,level:value,x:feature.x,z:feature.z,safe:off};
   return;
 }
 if(kind==='hazard'){
   if(off)return '停止中';
   p.health-=value;p.hitAt=now;if(p.health<=0)die(run,p,now);
   return feature.name+'から離れてください';
 }
 if(kind==='refuge'){
   if(run.claimed.has(id))return 'ここで物音を立てずに休める';
   run.claimed.add(id);p.infection=Math.max(0,p.infection-value);return '落ち着きを取り戻した';
 }
 for(const e of run.entities.values())if(e.level===p.level&&dist(e,p)<55)e.alert={x:feature.x+value,z:feature.z,until:now+7000};
 return '機械音が響いた';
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
 if(p.ride?.until>now)return;
 if(data.type==='teleport'&&p.status==='human'&&p.items[p.selected]?.type==='teleporter'&&!p.gate){
   const member=run.players.get(data.target);
   const human=member&&member!==p&&member.status==='human';
   if(data.target&&!human)return 'その探索者には移動できません';
   if(!human&&(!Number.isInteger(data.level)||data.level<0||data.level>maxLevel))return;
   const level=human?member.level:data.level,distWorld=worldAt(level);
   const x=p.x+Math.sin(p.yaw)*1.5,z=p.z+Math.cos(p.yaw)*1.5;
   if(!world.safe(x,z))return 'ゲートを開ける場所へ移動してください';
   p.gate={x,z,yaw:p.yaw,level,to:human?{x:member.x,z:member.z}:distWorld.entry,target:human?member.id:null,at:now,until:now+5550};
   p.gesture={kind:'slash',at:now,until:now+850};p.nextUse=now+850;
   return;
 }
 if(data.type==='inspect'&&p.status==='human'){if(Number.isFinite(data.yaw))p.yaw=Math.atan2(Math.sin(data.yaw),Math.cos(data.yaw));return inspectBody(run,p,world);}
 if(data.type==='interact'){
   const feature=world.features.find(q=>dist(p,q)<2.45);
   if(feature)return activate(run,p,feature,now);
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
   const inspected=inspectBody(run,p,world);if(inspected)return inspected;
   const item=world.loot.find(item=>dist(p,item)<2.5&&!run.claimed.has(key(p.level,item.id))&&world.visible(p,item));
   if(!item)return;
   if(!ammoTypes[item.type]&&p.items.some(held=>held?.type===item.type))return '同じアイテムを所持しています';
   if(!collect(p,item.type))return item.type==='shell'?'弾薬欄が満杯です':'アイテム欄が満杯です';
   run.claimed.add(key(p.level,item.id));return lootItems[item.type].name+'を拾った';
 }
 if(data.type==='reload'&&p.status==='human'&&!p.reloadAt){
   const selected=p.items[p.selected],gun=weapons[selected?.type];
   if(gun?.ammo&&rounds(p,gun.ammo)&&selected.loaded<gun.capacity)p.reloadAt=gesture(p,'reload',now);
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
 const weapon=weapons[item.type];
 if(weapon){
   if(p.reloadAt)return;
   p.nextUse=now+weapon.delay;
   if(weapon.ammo){
     if(!item.loaded)return '弾切れ　Rでリロード';
     item.loaded--;p.firedAt=now;
   }else p.gesture={kind:'slash',at:now,until:now+weapon.delay};
   const target=rayTarget(run,p,weapon.range,weapon.aim,q=>q.kind==='npc'||q.status==='entity');
   if(target){
     const distance=dist(p,target),hit=p.pitch>.15?'head':p.pitch<-.15?'leg':'chest';
     target.health-=(item.type==='shotgun'&&distance>6?42:weapon.damage)*(hit==='head'?1.18:1);
     target.hitAt=now;target.hitZone=hit;target.hitSide=Math.sin(p.yaw-target.yaw)>=0?1:-1;
     if(target.health<=0){
       if(target.kind==='npc'){
         target.deadUntil=now+50000;target.fallAt=now;
         run.splashes.set(target.id,{id:target.id,level:target.level,x:target.x,z:target.z,at:now,until:now+1150,hit:new Set()});
       }else die(run,target,now);
     }
   }
   if(weapon.ammo)for(const e of run.entities.values())if(e.level===p.level&&dist(e,p)<34)e.alert={x:p.x,z:p.z,until:now+4500};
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
 for(const [id,spill] of run.splashes)if(now-spill.at>5300)run.splashes.delete(id);
 const humans=[...run.players.values()].filter(p=>p.status==='human');
 for(const p of run.players.values()){
   if(p.status==='dead'&&now>=(p.respawnAt??0)){respawn(run,p);continue;}
   const world=worldAt(p.level);
   if(p.status==='entity'){
     if(p.pendingBite&&now>=p.pendingBite.at){
       const target=run.players.get(p.pendingBite.id);
       if(target?.status==='human'&&target.level===p.level&&target.grab?.by===p.id&&dist(target,p)<3.35){
         target.caughtAt=now;die(run,target,now);p.entitySeconds+=35;p.fedAt=now;
       }
       p.pendingBite=null;
     }
     p.entitySeconds-=dt;
     if(p.entitySeconds<=0){die(run,p,now);continue;}
   }
   if(p.status==='escaped')continue;
   if(p.ride){
     if(now<p.ride.until)continue;
     if(p.ride.safe)transfer(p,p.ride.level);else{p.caughtAt=now;p.slideDeath={...p.ride,at:now};p.z+=4.68;die(run,p,now);}
     p.ride=null;continue;
   }
   if(p.gate){
     const gate=p.gate;
     const target=run.players.get(gate.target);
     if(now>=gate.until||gate.target&&target?.status!=='human')p.gate=null;
     else if(now-gate.at>920&&dist(p,gate)<.80){
       const index=p.items.findIndex(i=>i?.type==='teleporter');
       if(index!==-1){
         p.items[index]=null;transfer(p,target?.level??gate.level);
         const to=target?arrival({players:new Map([[target.id,target]]),entities:run.entities}):gate.to;
         if(to&&worldAt(p.level).safe(to.x,to.z)){p.x=to.x;p.z=to.z;}
       }
       p.gate=null;continue;
     }
   }
   for(const splash of run.splashes.values()){
     if(p.status==='human'&&p.level===splash.level&&dist(p,splash)<3.1&&!splash.hit.has(p.id)&&now<splash.until){
       splash.hit.add(p.id);p.infection=Math.min(100,p.infection+15);p.soiledAt=now;
     }
   }
   if(now-p.lastInput<=550&&!(p.grab?.until>now)&&!(p.pendingBite?.at>now)){
     const sprint=p.input.sprint&&p.hunger>12&&p.thirst>12;
     const speed=p.status==='dead'?8:p.status==='entity'?5.3:sprint?6.1:3.65;
     world.move(p,p.input.x*speed*dt,p.input.z*speed*dt);
     if(p.status!=='dead'&&Math.hypot(p.input.x,p.input.z)>.15){
       const breach=world.floorBreach;
       const special=world.features.find(q=>['wall','drop','slide','portal'].includes(q.kind)&&dist(p,q)<.69);
       if(special){activate(run,p,special,now);continue;}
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
     const item=p.items[p.selected],gun=weapons[item?.type];
     if(gun?.ammo){const reserve=rounds(p,gun.ammo),count=Math.min(gun.capacity-item.loaded,reserve);item.loaded+=count;setRounds(p,gun.ammo,reserve-count);}
     p.reloadAt=0;
   }
   p.hunger=Math.max(0,p.hunger-dt*.045);
   p.thirst=Math.max(0,p.thirst-dt*(p.input.sprint?.13:.075));
   if(p.hunger===0||p.thirst===0){p.health-=dt*.76;if(p.health<=0){die(run,p,now);continue;}}
   const hostile=[...run.players.values(),...run.entities.values()].some(q=>q.level===p.level&&(q.kind==='npc'?q.health>0:q.status==='entity')&&dist(q,p)<9&&world.visible(q,p));
   const corpses=world.bodies.some(body=>dist(body,p)<4.2)||[...run.corpses.values()].some(body=>body.level===p.level&&dist(body,p)<4.2);
   const area=world.hazards.some(zone=>dist(zone,p)<4.8)||p.level===6||p.level===8;
   p.infection=clamp(p.infection+dt*((hostile?1.95:0)+(corpses?1.35:0)+(p.level===6?1:area?.34:0)),0,100);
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
   const near=humans.filter(p=>p.status==='human'&&p.level===e.level&&dist(p,e)<35&&((e.target===p.id&&e.awareUntil>now)||world.visible(e,p))).sort((a,b)=>dist(a,e)-dist(b,e));
   if(near.length){
     e.seenAt=now;e.awareUntil=now+3500;
     if(e.target!==near[0].id){e.target=near[0].id;e.noticeAt=now;e.watchUntil=now+620;delete e.carry;}
   }else if(now>=(e.awareUntil||0))e.target=null;
   else if(now-e.seenAt>18000){run.entities.delete(id);continue;}
   const patrol=e.alert?.until>now?e.alert:{x:e.home.x+Math.sin(now*.00029+e.home.id)*4.2,z:e.home.z+Math.cos(now*.00031+e.home.id)*4.2};
   if(!near.length){
     const body=[...run.corpses.values()].find(body=>body.level===e.level&&!body.eaten&&dist(body,e)<13);
     if(body&&!e.carry&&!e.feed){
       if(dist(body,e)<1.6){e.carry=body.id;e.dragUntil=now+1800;}
       else {patrol.x=body.x;patrol.z=body.z;}
     }
     const dragged=run.corpses.get(e.carry);
     if(dragged){dragged.x=e.x-Math.sin(e.yaw)*.85;dragged.z=e.z-Math.cos(e.yaw)*.85;}
     if(e.carry&&now>=e.dragUntil){
       e.feed={id:e.carry,until:now+2600};e.gesture={kind:'bite',at:now,until:now+2600};delete e.carry;
     }
     if(e.feed&&now<e.feed.until)continue;
     if(e.feed){const remains=run.corpses.get(e.feed.id);if(remains)remains.eaten=true;delete e.feed;}
   }else delete e.feed;
   const target=near[0]||patrol;
   if(e.watchUntil>now&&near.length){e.yaw=Math.atan2(target.x-e.x,target.z-e.z);continue;}
   const visible=world.visible(e,target);
   if(!visible&&now>=(e.routeAt||0)){e.route=route(world,e,target);e.routeAt=now+210;}
   const goal=visible?target:e.route;
   if(goal){
     const d=dist(e,goal);
     if(d>.9){
       e.yaw=Math.atan2(goal.x-e.x,goal.z-e.z);
       const speed=e.attack?.hit>now?.57:near.length?[4.35,6.3,4.9][e.variant]:1.1;
       world.move(e,Math.sin(e.yaw)*speed*dt,Math.cos(e.yaw)*speed*dt);
     }
   }
   if(e.attack&&now>=e.attack.hit){
     const victim=run.players.get(e.attack.target);
     if(victim?.status==='human'&&victim.level===e.level&&dist(e,victim)<2.5&&world.visible(e,victim)){
       victim.health-=e.variant===1?28:22;victim.infection=Math.min(100,victim.infection+7);victim.hitAt=now;
       if(victim.health<=0){victim.caughtAt=now;die(run,victim,now);}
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
 const actor=q=>({id:q.id,name:q.name,x:q.x,z:q.z,yaw:q.yaw,status:q.status,kind:q.kind,variant:q.variant,gesture:q.gesture,grab:q.grab,hitAt:q.hitAt,hitZone:q.hitZone,hitSide:q.hitSide,fallAt:q.fallAt,carry:q.carry,light:q.light});
 return {
   now,code:run.code,me:{...checkpoint(p),id:p.id,light:p.light,reloadAt:p.reloadAt,firedAt:p.firedAt,hitAt:p.hitAt,gesture:p.gesture,grab:p.grab,caughtAt:p.caughtAt,fedAt:p.fedAt,ride:p.ride,slideDeath:p.slideDeath,gate:p.gate,soiledAt:p.soiledAt},
   players:[...run.players.values()].filter(q=>q!==p&&near(q)&&q.status!=='escaped'&&q.status!=='dead').map(actor),
   entities:[...run.entities.values()].filter(q=>(q.health>0||now-q.fallAt<15000)&&near(q)).map(actor),
   loot:world.loot.filter(item=>dist(p,item)<58&&!run.claimed.has(key(level,item.id))),
   bodies:[...run.corpses.values()].filter(near).map(({items,...body})=>body),
   features:world.features.filter(q=>dist(p,q)<70),
   pursuit:[...run.entities.values()].some(e=>e.health>0&&e.target===p.id&&e.awareUntil>now),
   rosterTargets:[...run.players.values()].filter(q=>q!==p&&q.status==='human').map(q=>({id:q.id,name:q.name})),
   splashes:[...run.splashes.values()].filter(near).map(({hit,...splash})=>splash),
   marks:[...run.marks.values()].filter(near),
   roster:[...run.players.values()].map(q=>({name:q.name,level:q.level,status:q.status}))
 };
}
