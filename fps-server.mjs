import {jumpVelocity} from './public/fps/handling.mjs';
import {throwSpeed,throwVelocity,stepThrow} from './public/fps/throw-motion.mjs';
import {randomBytes} from 'node:crypto';
import {maps,arenaFor,trainingMap,move,unstuck,slideDuration,slideSpeed,movementSpeed,heightStep,sampleGround,solidAt,spawn,respawnLocation,obstacle,direction,rayBox} from './public/fps/arena.mjs';
import {weapons,starter,medPrice} from './public/fps/arsenal.mjs';

import {gadgets,gadgetCooldown} from './public/fps/gear.mjs';

const duration=120000,duelRespawn=3000,buyTime=30000,warmupTime=10000,targetScore=7;
const maxOverShield=90,overShieldDelay=5000,overShieldRate=100;
const teams=['A','B'];
let nextProjectile=0;
const roster=match=>[...match.seats.values()];
const active=p=>Boolean((p.socket||p.target)&&p.hp>0);
const center=p=>[p.x,eye(p),p.z];
const eye=p=>p.y+(p.crouch||p.slide?1.04:1.59);
const token=()=>randomBytes(24).toString('hex');
const limit=(n,a,b)=>Math.max(a,Math.min(b,n));

export function attachFps(io){
 const matches=new Map();
 function effect(match,kind,point,extra={}){
   io.to(match.id).emit('fpsEffect',{kind,point,...extra});
 }
 function projectile(match,owner,w,origin,vector,range=w.range,damage=w.damage,options={}){
   const id=++nextProjectile;
   match.bullets.push({id,origin,vector,left:range,speed:w.speed,damage,pellets:1,owner,team:owner.team,travel:0,...options});
   if(!options.silent&&w.family!=='melee')io.to(match.id).emit('fpsShot',{id:owner.id,weapon:w.id,origin,traces:[{id,vector,length:range,speed:w.speed}]});
 }
 function angle(p,data){
   if(!Number.isFinite(data?.yaw)||!Number.isFinite(data?.pitch))return false;
   p.yaw=Math.atan2(Math.sin(data.yaw),Math.cos(data.yaw));
   p.pitch=limit(data.pitch,-1.5,1.5);
   return true;
 }
 function meleeStrike(match,p,w,now,special){
   const origin=center(p),vector=direction(p.yaw,p.pitch);
   const combo=special?2:(p.comboWeapon===w.id&&now-p.comboAt<950?(p.combo+1)%3:0);
   if(!special)Object.assign(p,{combo,comboAt:now,comboWeapon:w.id});
   effect(match,special?'special':'slash',origin,{vector,color:w.color,player:p.id,combo});
   if(!special){
     projectile(match,p,{...w,speed:55},origin,vector,w.range,w.damage,{melee:true,pellets:0,silent:true});return;
   }
   if([0,1,4,6].includes(w.variant)){
     const spread=w.variant===4?.33:.14;
     for(const side of [-1,0,1]){
       projectile(match,p,w,origin,direction(p.yaw+side*spread,p.pitch),w.specialRange,Math.ceil(w.specialDamage/3));
     }
   }else projectile(match,p,w,origin,vector,w.specialRange,w.specialDamage);
 }
 function gloveBeam(match,p,w){
   const origin=center(p),vector=direction(p.yaw,p.pitch),arena=arenaFor(match.map);
   let distance=Math.min(24,obstacle(arena,origin,vector));
   for(const enemy of roster(match)){
     if(!active(enemy)||enemy.team===p.team)continue;
     distance=Math.min(distance,rayBox(origin,vector,[enemy.x-.33,enemy.y,enemy.z-.33],[enemy.x+.33,eye(enemy)+.18,enemy.z+.33]));
   }
   const end=origin.map((n,i)=>n+vector[i]*distance);
   effect(match,'volta',origin,{end,vector,player:p.id});
   projectile(match,p,w,origin,vector,distance+.025,w.specialDamage,{speed:1400,silent:true,pellets:0});
 }
 function meleeAction(match,p,w,now){
   if(w.id==='Volta'){meleeStrike(match,p,w,now,true);return;}
   const origin=center(p),vector=direction(p.yaw,p.pitch);
   if(w.ability==='return'||['Crescent','Twin Blades','Orbit'].includes(w.id)){
     const range=Math.min(w.specialRange,obstacle(arenaFor(match.map),origin,vector));
     effect(match,'boomerang',origin,{vector,range,color:w.color,player:p.id,weapon:w.id});
     if(range>.04)projectile(match,p,w,origin,vector,range,w.specialDamage,{returns:true,silent:true,pellets:0});
   }else if(w.id==='Atlas'||w.ability==='slam'||w.ability==='burst'){
     effect(match,'ground-slam',[p.x,p.y,p.z],{vector,color:w.color,player:p.id});
     for(const target of roster(match)){
       if(!active(target)||target.team===p.team)continue;
       const aim=[target.x-p.x,target.y+1-origin[1],target.z-p.z],d=Math.hypot(...aim);
       if(d>.05&&d<(w.ability==='burst'?8:6))projectile(match,p,w,origin,aim.map(n=>n/d),d+.1,w.specialDamage,{silent:true,pellets:0,targetId:target.id});
     }
   }else if(w.id==='Pike'||w.ability==='thrust'||w.ability==='dash'||w.ability==='pull'){
     effect(match,'special',origin,{vector,color:w.color,player:p.id});
     if(w.ability==='dash')p.impulse={x:vector[0]*13,z:vector[2]*13};
     projectile(match,p,{...w,speed:71},origin,vector,w.specialRange,w.specialDamage,{pullTarget:w.ability==='pull'});
   }else if(w.ability==='arc'||w.ability==='sweep'||w.id==='Thread'||w.id==='Ember'){
     effect(match,'sweep',origin,{vector,color:w.color,player:p.id});
     for(const a of w.ability==='arc'?[-.14,0,.14]:[-.35,0,.35])projectile(match,p,w,origin,direction(p.yaw+a,p.pitch),w.specialRange,Math.ceil(w.specialDamage/2));
   }else meleeStrike(match,p,w,now,true);
 }
 function targets(match,now){
   for(const p of roster(match)){
     if(!p.target)continue;
     if(!p.hp&&now>=p.respawn){p.hp=100;p.shield=50;}
     if(p.moving){
       p.z=p.track+Math.sin((now-match.started)/1000*p.pace)*4;
       p.yaw=Math.sin((now-match.started)/1000*p.pace)<0?0:Math.PI;
     }
   }
 }
 function useGadget(match,p,data,now){
   if(!angle(p,data)||(p.gadgetUntil||0)>now)return;
   const arena=arenaFor(match.map),point=center(p),vector=direction(p.yaw,p.pitch);
   if(p.gadget==='grapple'){
     const distance=obstacle(arena,point,vector);
     if(!Number.isFinite(distance)||distance<2||distance>36)return;
     p.pull=point.map((n,i)=>n+vector[i]*(distance-.72));
     p.pullUntil=now+1550;
     effect(match,'grapple',point,{end:p.pull});
   }else if(p.gadget==='glider'){
     p.vy=34;p.gliderLift=true;p.gliderLanding=true;p.crouch=false;p.slide=0;
     effect(match,'lift',point,{player:p.id});
   }else{
     const speed=throwSpeed(data.charge);
     match.throws.push({owner:p,kind:p.gadget,point,velocity:throwVelocity(vector,speed),at:now});
     effect(match,'throw',point,{vector,speed,gear:p.gadget});
   }
   p.gadgetUntil=now+gadgetCooldown;
 }
 function resolveThrow(match,arena,g,now){
   if(g.kind==='shock'){
     effect(match,'shock',g.point);
     for(const p of roster(match)){
       if(!active(p)||p.target)continue;
       const dx=p.x-g.point[0],dy=p.y+.35-g.point[1],dz=p.z-g.point[2],distance=Math.hypot(dx,dy,dz);
       if(distance>=7||distance>.15&&obstacle(arena,[g.point[0],g.point[1]+.10,g.point[2]],[dx/distance,dy/distance,dz/distance])<distance-.25)continue;
       const force=1-distance/8, horizontal=Math.hypot(dx,dz)||1;
       p.impulse={x:dx/horizontal*force*18,z:dz/horizontal*force*18};p.vy=Math.max(p.vy,6+force*7);
     }
   }else if(active(g.owner)){
     const [x,y,z]=g.point;
     const places=[[x,z],...[.5,1,1.5].flatMap(r=>[[x+r,z],[x-r,z],[x,z+r],[x,z-r]])];
     for(const [px,pz] of places){
       const floor=sampleGround(arena,px,pz,y+.45);
       if(Math.abs(px)>=72||Math.abs(pz)>=68||solidAt(arena,px,floor,pz)||Math.abs(y-floor)>=1.4)continue;
       Object.assign(g.owner,{x:px,y:floor,z:pz,vy:0,slide:0,relocatedAt:now});
       effect(match,'pearl',[px,floor,pz]);break;
     }
   }
 }
 function stepThrows(match,arena,now,dt){
   match.throws=match.throws.filter(g=>{
     if(g.landAt){
       if(now<g.landAt)return true;
       resolveThrow(match,arena,g,now);return false;
     }
     const landed=stepThrow(arena,g.point,g.velocity,dt);
     if(now-g.at>5000)return false;
     if(!landed)return true;
     g.landAt=now+(g.kind==='shock'?300:0);
     return true;
   });
 }
 function movementGear(p,now,dt){
   let x=0,z=0;
   if(p.impulse){
     x=p.impulse.x;z=p.impulse.z;
     p.impulse={x:x*Math.exp(-dt*3),z:z*Math.exp(-dt*3)};
     if(Math.hypot(x,z)<.1)p.impulse=null;
   }
   if(p.pull&&now<p.pullUntil){
     const [dx,dy,dz]=p.pull.map((n,i)=>n-[p.x,p.y+1.05,p.z][i]);
     const d=Math.hypot(dx,dy,dz);
     if(d>1){x+=dx/d*17;z+=dz/d*17;p.vy=dy/d*17;}
     else p.pull=null;
   }
   if(p.gliding){
     if(now>=p.gliderUntil)p.gliding=false;
     else {const heading=direction(p.yaw,0);x+=heading[0]*9;z+=heading[2]*9;p.vy=Math.max(p.vy,-2.4);}
   }
   return {x,z};
 }

 function buyPhase(match,now,first=false){
   match.phase=first?'warmup':'buy';match.until=now+(first?warmupTime:buyTime);match.started=0;
   match.bullets.length=0;match.throws.length=0;match.kills={A:0,B:0};match.winner=null;match.round++;
   for(const p of roster(match).filter(p=>p.team)){
     Object.assign(p,spawn(p.team,p.index),{hp:100,shield:100,overShield:maxOverShield,overShieldAt:0,revealUntil:0,spawnTagUntil:0,stationaryAt:null,relocatedAt:0,respawn:0,lastShot:0,reload:0,heal:0,shopClosed:first,crouch:false,slide:0,slideAfter:0,input:{x:0,z:0},inputAt:0,guardAt:0,guardDamage:0,gliding:false,gliderLift:false,gliderLanding:false,pull:null,impulse:null,doubleUsed:false});
     for(const weapon of p.inventory)p.ammo[weapon]=weapons[weapon].magazine;
   }
 }
 function showPelletTotals(shot){
   for(const hit of shot.hits.values()){
     shot.owner.socket?.emit('fpsHit',hit);
   }
   shot.hits.clear();
 }
 function finish(match,winner,now,forfeit=false){
   for(const shot of new Set(match.bullets.map(b=>b.shot).filter(Boolean)))showPelletTotals(shot);
   match.phase='result';match.winner=winner;match.bullets.length=0;
   if(winner){
     match.score[winner]++;
     for(const p of roster(match))if(p.team===winner)p.cash+=250;
   }
   match.finished=forfeit||Boolean(winner&&match.score[winner]>=targetScore);
   match.forfeit=forfeit;
   match.until=now+(match.finished?7600:2800);
 }
 function stepBullets(match,arena,now,dt){
   const reflected=[];
   match.bullets=match.bullets.filter(b=>{
     const through=Math.min(b.speed*dt,b.left),[x,y,z]=b.origin;
     let depth=Math.min(through,obstacle(arena,b.origin,b.vector)),hit=null;
     for(const enemy of roster(match)){
       if(!active(enemy)||enemy.team===b.team||(b.targetId&&b.targetId!==enemy.id))continue;
       const distance=rayBox(b.origin,b.vector,[enemy.x-.33,enemy.y,enemy.z-.33],[enemy.x+.33,eye(enemy)+.18,enemy.z+.33]);
       if(distance<depth){depth=distance;hit=enemy;}
     }
     const end=[x+b.vector[0]*depth,y+b.vector[1]*depth,z+b.vector[2]*depth];
     b.left-=depth;b.travel+=depth;b.origin=end;
     if(hit){
       const critical=end[1]>eye(hit)-.12;
       const damage=Math.max(1,Math.round(b.damage*(critical?1.35:1)*(b.pellets>1?Math.max(.35,1-b.travel*.024):1)));
       if(hit.guardAt&&now-hit.guardAt>=140&&now>=hit.disarmedUntil&&weapons[hit.slots[hit.slot]]?.family==='melee'&&b.pellets>0&&!b.melee){
         const vector=b.vector.map(n=>-n), origin=end.map((n,i)=>n+vector[i]*.07),id=++nextProjectile;
         hit.guardDamage+=damage;
         if(hit.guardDamage>=250){hit.disarmedUntil=now+10000;hit.guardAt=0;}
         if((b.bounces||0)<8){
           reflected.push({...b,id,origin,vector,owner:hit,team:hit.team,shot:null,bounces:(b.bounces||0)+1});
           io.to(match.id).emit('fpsShot',{id:hit.id,weapon:hit.slots[hit.slot],origin,traces:[{id,vector,length:b.left,speed:b.speed}]});
         }
         effect(match,'reflect',end,{player:hit.id,vector});
         if(b.id)io.to(match.id).emit('fpsBulletStop',{id:b.id,distance:b.travel});
         if(b.shot&&!--b.shot.pending)showPelletTotals(b.shot);
         return false;
       }
       if(b.pullTarget&&!hit.target){
         const dx=b.owner.x-hit.x,dz=b.owner.z-hit.z,n=Math.hypot(dx,dz)||1;
         hit.impulse={x:dx/n*10,z:dz/n*10};
       }
       const overAbsorbed=Math.min(hit.overShield,damage);
       hit.overShield-=overAbsorbed;
       hit.overShieldAt=now+overShieldDelay;
       const remaining=damage-overAbsorbed;
       const absorbed=Math.min(hit.shield,remaining);
       const healthDamage=Math.min(hit.hp,remaining-absorbed);
       hit.shield-=absorbed;hit.hp-=healthDamage;
       if(hit.heal)hit.heal=now+5000;
       hit.stationaryAt=null;
       hit.socket?.emit('fpsImpact');
       if(b.melee)effect(match,'melee-hit',end);
       const shieldDamage=overAbsorbed+absorbed,dealt=shieldDamage+healthDamage;
       if(b.shot){
         const total=b.shot.hits.get(hit.id);
         if(total){
           total.damage+=dealt;total.shieldDamage+=shieldDamage;total.healthDamage+=healthDamage;
         }else b.shot.hits.set(hit.id,{point:end,damage:dealt,shieldDamage,healthDamage});
       }else b.owner.socket?.emit('fpsHit',{point:end,damage:dealt,shieldDamage,healthDamage});
       if(!hit.hp){
         io.to(match.id).emit('fpsDeath',{id:hit.id,point:[hit.x,hit.y,hit.z],yaw:hit.yaw,suit:hit.suit,team:hit.team,
           vector:b.vector,zone:critical?'head':'body'});
         b.owner.cash+=150;match.kills[b.team]++;
         b.owner.socket?.emit('fpsElimination',{player:hit.name,defeated:false});
         hit.socket?.emit('fpsElimination',{player:b.owner.name,defeated:true});
         hit.heal=hit.reload=hit.guardAt=0;hit.gliding=hit.gliderLift=hit.gliderLanding=false;
         hit.respawn=now+(hit.target?1500:match.duel?duelRespawn:Math.round(4000+11000*limit((now-match.started)/match.duration,0,1)));
       }
     }
     const flying=!hit&&b.left>0&&depth>=through-.0001;
     if(!flying&&b.returns&&active(b.owner)){
       const [dx,dy,dz]=center(b.owner).map((n,i)=>n-end[i]),distance=Math.hypot(dx,dy,dz);
       if(distance>.08){
         const vector=[dx/distance,dy/distance,dz/distance];
         effect(match,'boomerang-return',end,{player:b.owner.id,range:distance});
         reflected.push({...b,origin:end.map((n,i)=>n+vector[i]*.045),vector,left:distance,speed:27,returns:false,travel:0});
       }
     }
     if(!flying){
       if(b.id)io.to(match.id).emit('fpsBulletStop',{id:b.id,distance:b.travel});
       if(b.shot&&!--b.shot.pending)showPelletTotals(b.shot);
     }
     return flying;
   });
   match.bullets.push(...reflected);
 }
 function state(match,p,now){
   return {id:match.id,map:match.map,training:match.training===true,phase:match.phase,duel:match.duel,round:match.round,forfeit:match.forfeit,now,until:match.until,score:match.score,kills:match.kills,winner:match.winner,finished:match.finished,
     players:roster(match).filter(q=>(q.socket||q.target)&&q.team).map(q=>({id:q.id,name:q.name,team:q.team,x:q.x,y:q.y,z:q.z,yaw:q.yaw,pitch:q.pitch,hp:q.hp,shield:q.shield,overShield:q.overShield,suit:q.suit,gliding:q.gliding===true,lifting:q.gliderLift===true,guarding:Boolean(q.guardAt),disarmed:q.disarmedUntil>now,target:q.target===true,respawn:q.respawn,spawnTagUntil:q.spawnTagUntil||0,slide:q.slide,slideDirection:q.slide?q.slideDirection:null,crouch:q.crouch,weapon:q.slots[q.slot],healing:Boolean(q.heal),aim:q.aim===true,sprint:q.sprint===true&&now-q.inputAt<190,airborne:Math.abs(q.vy||0)>.05||q.y>sampleGround(arenaFor(match.map),q.x,q.z,q.y+.06)+.06})),
     me:{id:p.id,team:p.team,spectator:!p.team,inventory:p.inventory,relocatedAt:p.relocatedAt,canRelocate:canRelocate(match,p,now),revealUntil:match.duel&&p.hp?p.revealUntil:0,slots:p.slots,slot:p.slot,cash:p.cash,ammo:p.ammo,meds:p.meds,heal:p.heal,reload:p.reload,reloadDuration:p.reloadDuration,shopClosed:p.shopClosed,gadget:p.gadget,gadgetUntil:p.gadgetUntil,specialUntil:p.specialUntil,disarmedUntil:p.disarmedUntil}};
 }
 function close(match){
   matches.delete(match.id);
   for(const p of roster(match))p.socket?.emit('fpsEnd');
   match.onFinish();
 }
 function register(members,map,onFinish){
   if(members.length<2||members.length>10)return null;
   const duel=members.length===2;
   const match={id:token(),duel,duration,round:0,map:maps[map]?map:0,onFinish,seats:new Map(),phase:'connect',until:Date.now()+60000,score:{A:0,B:0},kills:{A:0,B:0},bullets:[],throws:[]};
   matches.set(match.id,match);
   return members.map((member,i)=>addSeat(match,member,teams[i%2],Math.floor(i/2)));
 }
 function training(member,onFinish){
   const id=token(),now=Date.now();
   const match={id,training:true,duel:false,duration,round:1,map:trainingMap,onFinish,seats:new Map(),phase:'connect',until:now+60000,score:{A:0,B:0},kills:{A:0,B:0},bullets:[],throws:[]};
   matches.set(id,match);
   const seat=addSeat(match,member,'A',0);
   const p=match.seats.get(seat.access);
   p.inventory=Object.keys(weapons);
   Object.assign(p,{x:-23,y:0,z:0,meds:3,slots:[starter,'Aster','Twin Blades']});
   for(const w of Object.values(weapons))p.ammo[w.id]=w.magazine;
   for(let i=0;i<5;i++){
     const key='target-'+i;
     match.seats.set(key,{id:key,target:true,moving:i%2===1,track:(i-2)*6,pace:1+i*.28,team:'B',x:5+i*6,y:0,z:(i-2)*6,slots:[],hp:100,shield:50,overShield:0,yaw:Math.PI/2,pitch:0,suit:i,respawn:0,name:'標的 '+(i+1)});
   }
   return seat;
 }
 function addSeat(match,{id,name,suit},team,index,late=false){
   const access=token();
   match.seats.set(access,{id,name,suit,team,index,late,socket:null,expires:late?Date.now()+20000:0,
     ...spawn(team,index),hp:0,shield:0,overShield:0,respawn:0,slide:0,crouch:false,
     gadget:'shock',gadgetUntil:0,specialUntil:0,disarmedUntil:0,guardAt:0,guardDamage:0,cash:0,meds:1,inventory:[starter],slots:[starter,null,null],slot:0,
     ammo:{[starter]:weapons[starter].magazine},input:{x:0,z:0},inputAt:0});
   return {id,match:match.id,access};
 }
 function availability(id){
   const match=matches.get(id);
   if(!match||match.finished)return null;
   const seats=roster(match).filter(p=>!p.expires||p.expires>Date.now());
   return Object.fromEntries(teams.map(team=>[team,seats.filter(p=>p.team===team).length]));
 }
 function joinLate(id,member,choice){
   const match=matches.get(id),counts=availability(id);
   if(!counts||roster(match).some(p=>p.id===member.id&&(!p.expires||p.expires>Date.now())))return null;
   const full=teams.every(team=>counts[team]>=5);
   const team=full||choice==='watch'?null:choice;
   if(team!==null&&(!teams.includes(team)||counts[team]>=5))return null;
   const taken=new Set(roster(match).filter(p=>p.team===team&&(!p.expires||p.expires>Date.now())).map(p=>p.index));
   const index=team?Array.from({length:5},(_,i)=>i).find(i=>!taken.has(i)):0;
   return addSeat(match,member,team,index,true);
 }
 function release(seat){
   const match=matches.get(seat?.match);
   if(!match)return;
   const player=match.seats.get(seat.access);
   match.seats.delete(seat.access);
   player?.socket?.disconnect();
 }

 function canRelocate(match,p,now){
   return !match.training&&match.phase==='fight'&&active(p)&&p.stationaryAt!=null&&
     now-p.stationaryAt>=5000&&(now-p.inputAt>=190||Math.hypot(p.input.x,p.input.z)<.08)&&!p.crouch&&!p.slide&&!p.heal;
 }
 function relocate(match,p,arena,players,now){
   Object.assign(p,respawnLocation(arena,p,players),{
     crouch:false,slide:0,gliding:false,gliderLift:false,gliderLanding:false,input:{x:0,z:0},inputAt:0,stationaryAt:null,respawn:0,relocatedAt:now,
     spawnTagUntil:now+5000,revealUntil:match.duel?now+3000:0
   });
 }
 io.on('connection',socket=>{
   let match,p;
   socket.on('fpsJoin',(req,reply)=>{
     if(typeof reply!=='function'||p)return;
     const next=matches.get(req?.match),seat=next?.seats.get(req?.access);
     if(!seat||seat.socket||(seat.expires&&seat.expires<=Date.now()))return reply('対戦に参加できません');
     const reconnecting=seat.reconnect===true;
     match=next;p=seat;p.socket=socket;p.loaded=false;p.expires=0;p.reconnect=false;socket.join(match.id);
     if(p.late&&p.team&&roster(match).filter(q=>q.team&&q.socket).length>2)match.duel=false;
     if(p.late&&!reconnecting&&p.team&&match.phase!=='connect'){
       if(match.phase==='fight')relocate(match,p,arenaFor(match.map),roster(match),Date.now());
       Object.assign(p,{hp:100,shield:100,overShield:maxOverShield,overShieldAt:0,shopClosed:match.phase!=='buy'});
     }
     reply(null);
   });
   socket.on('fpsLoaded',()=>{if(p&&match.phase==='connect')p.loaded=true;});
   socket.on('fpsRelocate',()=>{
     const now=Date.now();
     if(p&&canRelocate(match,p,now))relocate(match,p,arenaFor(match.map),roster(match),now);
   });
   socket.on('disconnect',()=>{
     if(!p||p.socket!==socket)return;
     p.socket=null;p.input={x:0,z:0};p.inputAt=0;p.reconnect=true;
     if(match.phase!=='connect')p.expires=Date.now()+15000;
   });
   const live=()=>p&&match.phase==='fight'&&active(p);
   socket.on('fpsInput',data=>{
     if(!p||!active(p)||!['warmup','buy','fight'].includes(match.phase))return;
     const {x,z,yaw,pitch}=data||{};
     if(![x,z,yaw,pitch].every(Number.isFinite)||Math.hypot(x,z)>1.01)return;
     Object.assign(p,{input:{x,z},yaw:Math.atan2(Math.sin(yaw),Math.cos(yaw)),pitch:limit(pitch,-1.5,1.5),aim:!p.heal&&data.aim===true,sprint:data.sprint===true,inputAt:Date.now()});
   });
   socket.on('fpsJump',()=>{
     if(!live())return;
     if(p.gliderLift)return;
     if(p.gliding){p.gliding=false;p.vy=Math.min(p.vy,-6);return;}
     const arena=arenaFor(match.map),w=weapons[p.slots[p.slot]];
     if(Math.abs(p.vy||0)<.05){p.vy=p.slide?8.05:jumpVelocity;return;}
     if(w?.doubleJump&&!p.doubleUsed&&Date.now()>=p.disarmedUntil){p.doubleUsed=true;p.vy=6.4;return;}
     const v=direction(p.yaw,0);
     if(!p.wallKicked&&p.vy<1&&obstacle(arena,[p.x,p.y+.8,p.z],v)<.66){
       p.wallKicked=true;p.vy=6;p.impulse={x:-v[0]*7,z:-v[2]*7};
     }else if(!p.wallKicked){
       const x=p.x+v[0]*.95,z=p.z+v[2]*.95,next=sampleGround(arena,x,z,p.y+1.25);
       if(next>p.y+.32&&!solidAt(arena,x,next,z)&&obstacle(arena,[p.x,p.y+.9,p.z],v)<.85){
         p.wallKicked=true;p.vy=5.4;p.impulse={x:v[0]*4.5,z:v[2]*4.5};
       }
     }
   });
   socket.on('fpsGadgetSelect',id=>{
     if(p&&Object.hasOwn(gadgets,id)&&(match.training||['warmup','buy'].includes(match.phase)))p.gadget=id;
   });
   socket.on('fpsGadget',data=>{if(live()&&!p.heal)useGadget(match,p,data,Date.now());});
   socket.on('fpsMeleeAction',data=>{
     if(!live()||p.heal||p.guardAt)return;
     const w=weapons[p.slots[p.slot]],now=Date.now();
     if(w?.family!=='melee'||now<Math.max(p.disarmedUntil,p.specialUntil)||!angle(p,data))return;
     p.specialUntil=now+w.cooldown;meleeAction(match,p,w,now);
   });
   socket.on('fpsVoltaCharge',data=>{
     if(!p)return;
     if(data?.cancel){p.voltaAt=0;return;}
     const w=weapons[p.slots[p.slot]],now=Date.now();
     if(!live()||p.heal||p.guardAt||w?.id!=='Volta'||now<Math.max(p.disarmedUntil,p.specialUntil))return;
     if(!data?.release){p.voltaAt=now;return;}
     const ready=p.voltaAt&&now-p.voltaAt>=485;p.voltaAt=0;
     if(ready&&angle(p,data)){p.specialUntil=now+w.cooldown;gloveBeam(match,p,w);}
   });
   socket.on('fpsGuard',data=>{
     if(!p)return;
     const w=weapons[p.slots[p.slot]],now=Date.now();
     if(data?.down!==true){
       const started=p.guardAt;p.guardAt=0;
       if(live()&&!p.heal&&w?.family==='melee'&&started&&now-started<220&&now>=Math.max(p.disarmedUntil,p.specialUntil)&&angle(p,data)){
         p.specialUntil=now+w.cooldown;meleeStrike(match,p,w,now,true);
       }
       return;
     }
     if(live()&&w?.family==='melee'&&!p.heal&&!p.guardAt&&now>=p.disarmedUntil){p.guardAt=now;p.guardDamage=0;}
   });
   socket.on('fpsStance',input=>{
     if(!live())return;
     const now=Date.now(),arena=arenaFor(match.map);
     const valid=[input?.x,input?.z].every(Number.isFinite)&&Math.hypot(input.x,input.z)<=1.01;
     const vector=valid?input:now-p.inputAt<210?p.input:{x:0,z:0};
     const speed=Math.hypot(vector.x,vector.z);
     if(speed>.22){
       if(now<p.slideAfter||p.vy>.05||p.y>sampleGround(arena,p.x,p.z,p.y+.06)+.05)return;
       p.slide=now+slideDuration;p.slideAfter=now+1370;p.crouch=false;p.slideDirection={x:vector.x/speed,z:vector.z/speed};
     }else if(p.crouch){
       if(!solidAt(arenaFor(match.map),p.x,p.y,p.z))p.crouch=false;
     }else p.crouch=true;
   });
   socket.on('fpsSwitch',slot=>{
     if(p?.hp>0&&!p.heal&&Number.isInteger(slot)&&p.slots[slot]){p.slot=slot;p.reload=0;p.guardAt=0;p.voltaAt=0;}
   });
   socket.on('fpsEquip',(request,reply)=>{
     const {weapon,slot}=request||{};
     if(typeof reply!=='function')return;
     if(!p?.hp||p.heal||!['warmup','buy','fight'].includes(match.phase))return reply('今は装備を変更できません');
     if(!p.inventory.includes(weapon)||![0,1,2].includes(slot))return reply('武器を選んでください');
     const oldSlot=p.slots.indexOf(weapon);
     if(oldSlot===slot)return reply(null);
     if(oldSlot>=0)p.slots[oldSlot]=p.slots[slot];
     p.slots[slot]=weapon;p.slot=slot;p.reload=0;p.guardAt=0;p.voltaAt=0;return reply(null);
   });
   socket.on('fpsHeal',reply=>{
     const feedback=typeof reply==='function'?reply:()=>{};
     if(!live())return feedback('交戦中に使えます');
     if(p.heal)return feedback('回復中です');
     if(!p.meds)return feedback('回復アイテムがありません');
     if(p.hp===100&&p.shield===100)return feedback('体力とシールドは満タンです');
     p.heal=Date.now()+5000;p.reload=0;p.aim=false;p.guardAt=0;p.voltaAt=0;feedback(null);
   });
   socket.on('fpsShopClose',()=>{if(p&&match.phase==='buy')p.shopClosed=true;});
   socket.on('fpsBuy',(req,reply)=>{
     if(typeof reply!=='function')return;
     if(!p?.hp||match.phase!=='buy'||p.shopClosed)return reply('ショップは閉じています');
     if(req?.weapon==='med'){
       if(p.meds>=3||p.cash<medPrice)return reply('購入できません');
       p.cash-=medPrice;p.meds++;return reply(null);
     }
     if(!Object.hasOwn(weapons,req?.weapon))return reply('武器を選択してください');
     const weapon=weapons[req.weapon];
     if(p.cash<weapon.price||p.inventory.includes(weapon.id))return reply('購入できません');
     p.cash-=weapon.price;p.inventory.push(weapon.id);p.ammo[weapon.id]=weapon.magazine;reply(null);
   });
   socket.on('fpsReload',()=>{
     if(!live()||p.reload||p.heal)return;
     const w=weapons[p.slots[p.slot]];
     if(w.family!=='melee'&&p.ammo[w.id]<w.magazine){
       p.reloadDuration=w.family==='sg'&&!['twin-barrel','over-under','box-fed','drum'].includes(w.model)?(w.magazine-p.ammo[w.id])*w.reload/5:w.reload;
       p.reload=Date.now()+p.reloadDuration;
     }
   });
   socket.on('fpsFire',aiming=>{
     if(!live()||p.reload||p.heal)return;
     const now=Date.now(),w=weapons[p.slots[p.slot]];
     if(w.family==='melee'){
       if(w.id==='Volta'||now<p.disarmedUntil||p.guardAt||now-p.lastShot<w.interval||!angle(p,aiming))return;
       p.lastShot=now;meleeStrike(match,p,w,now,false);return;
     }
     if(!p.ammo[w.id]||now-p.lastShot<w.interval)return;
     p.lastShot=now;p.ammo[w.id]--;
     if(typeof aiming==='boolean')p.aim=aiming;
     if(typeof aiming?.aim==='boolean'&&Number.isFinite(aiming.yaw)&&Number.isFinite(aiming.pitch)){
       p.aim=aiming.aim;p.yaw=Math.atan2(Math.sin(aiming.yaw),Math.cos(aiming.yaw));p.pitch=limit(aiming.pitch,-1.5,1.5);
     }
     const view=[p.x,eye(p),p.z],arena=arenaFor(match.map),traces=[];
     const forward=direction(p.yaw,p.pitch),right=[Math.cos(p.yaw),0,-Math.sin(p.yaw)];
     const up=[-Math.sin(p.pitch)*forward[0]/(Math.cos(p.pitch)||1),Math.cos(p.pitch),-Math.sin(p.pitch)*forward[2]/(Math.cos(p.pitch)||1)];
     const offset=view.map((_,i)=>forward[i]*(.50+w.length)+right[i]*(p.aim?0:.205)-up[i]*(p.aim?.063:.22));
     const reach=Math.hypot(...offset),fromEye=offset.map(n=>n/reach);
     const clear=Math.min(reach,Math.max(0,obstacle(arena,view,fromEye)-.018));
     const origin=view.map((n,i)=>n+fromEye[i]*clear);
     const aimDistance=Math.max(.10,Math.min(w.range,obstacle(arena,view,forward)));
     const shot=w.pellets>1?{owner:p,hits:new Map(),pending:0}:null;
     for(let i=0;i<w.pellets;i++){
       const r=Math.sqrt(Math.random())*w.spread*(p.aim?.5:1)*(p.slide?1.5:1),angle=Math.random()*Math.PI*2;
       const sight=direction(p.yaw+Math.cos(angle)*r,p.pitch+Math.sin(angle)*r);
       const flight=view.map((n,j)=>n+sight[j]*aimDistance-origin[j]);
       const length=Math.hypot(...flight);
       const vector=length>.001?flight.map(n=>n/length):sight;
       const id=i<4?++nextProjectile:0;
       const range=clear<reach?0:Math.min(w.range,obstacle(arena,origin,vector));
       if(range>0){
         if(shot)shot.pending++;
         match.bullets.push({id,shot,origin,vector,left:w.range,speed:w.speed,damage:w.damage,pellets:w.pellets,owner:p,team:p.team,travel:0});
       }
       if(id&&range>0)traces.push({id,vector,length:range});
     }
     io.to(match.id).emit('fpsShot',{id:p.id,weapon:w.id,origin,traces});
   });
 });
 let then=Date.now(),publish=0;
 setInterval(()=>{
   const now=Date.now(),dt=Math.min(.05,(now-then)/1000);then=now;
   for(const match of matches.values()){
     for(const [access,p] of match.seats)if(p.expires&&p.expires<=now)match.seats.delete(access);
     const players=roster(match),arena=arenaFor(match.map);
     if(match.phase==='connect'){
       if(players.filter(p=>p.team&&!p.late&&!p.target).every(p=>p.socket&&p.loaded)){
         if(match.training){
           Object.assign(match,{phase:'fight',started:now,until:now+86400000});
           for(const p of players.filter(p=>!p.target))Object.assign(p,{hp:100,shield:100,overShield:90,shopClosed:true});
         }else buyPhase(match,now,true);
       }
       else if(now>=match.until){close(match);continue;}
     }
     if(!players.some(p=>p.socket)&&match.phase!=='connect'){close(match);continue;}
     if(match.phase==='result'&&now>=match.until){
       if(match.finished){close(match);continue;}
       buyPhase(match,now);
     }
     if(['warmup','buy'].includes(match.phase)&&now>=match.until){
       match.phase='fight';match.started=now;match.until=now+match.duration;
     }
     if(['warmup','buy','fight'].includes(match.phase)){
       for(const p of players){
         if(!active(p)||p.target)continue;
         if(p.slide&&now>=p.slide){
           p.slide=0;
           if(solidAt(arena,p.x,p.y,p.z))p.crouch=true;
         }
         const sliding=p.slide>now,vector=sliding?p.slideDirection:now-p.inputAt<190?p.input:{x:0,z:0};
         const speed=sliding?slideSpeed(p.slide-now):movementSpeed(p.heal,p.crouch,p.sprint,p.aim);
         const fenced=match.phase!=='fight',before=[p.x,p.y,p.z];
         if(!unstuck(arena,p,fenced)){
           if(fenced)Object.assign(p,spawn(p.team,p.index));
           else relocate(match,p,arena,players,now);
         }
         const extra=movementGear(p,now,dt),wasAirborne=Math.abs(p.vy||0)>.05;
         if(p.gliding)p.gliderLanding=true;
         move(arena,p,(vector.x*speed+extra.x)*dt,(vector.z*speed+extra.z)*dt,fenced);heightStep(arena,p,dt);
         if(p.gliderLift&&p.vy<=.5){
           p.gliderLift=false;p.gliding=true;p.gliderUntil=now+14000;
           effect(match,'glider',center(p),{player:p.id});
         }else if(wasAirborne&&!p.vy){
           if(p.gliderLanding){effect(match,'land',[p.x,p.y,p.z],{player:p.id});p.gliderLanding=p.gliding=false;}
           p.doubleUsed=p.wallKicked=false;
         }
         if(match.phase==='fight'&&!p.crouch&&!sliding&&!p.heal&&!p.vy&&Math.hypot(vector.x,vector.z)<.08&&
           Math.hypot(p.x-before[0],p.y-before[1],p.z-before[2])<.012)p.stationaryAt??=now;
         else p.stationaryAt=null;
         if(p.overShield<maxOverShield&&now>=p.overShieldAt+overShieldRate){
           const recharge=Math.floor((now-p.overShieldAt)/overShieldRate);
           p.overShield=Math.min(maxOverShield,p.overShield+recharge);
           p.overShieldAt+=recharge*overShieldRate;
         }
         if(p.heal&&now>=p.heal){
           const health=Math.min(70,100-p.hp);
           p.meds--;p.hp+=health;p.shield=Math.min(100,p.shield+70-health);p.heal=0;
         }
         if(p.reload&&now>=p.reload){const w=p.slots[p.slot];p.ammo[w]=weapons[w].magazine;p.reload=0;}
       }
     }
     if(match.phase==='fight'){
       if(now>=match.until){
         finish(match,match.kills.A===match.kills.B?null:match.kills.A>match.kills.B?'A':'B',now);
       }else{
         stepThrows(match,arena,now,dt);
         if(match.training)targets(match,now);
         stepBullets(match,arena,now,dt);
         if(match.training){
           if(now>=publish)for(const p of players)p.socket?.volatile.emit('fpsState',state(match,p,now));
           continue;
         }
         const remaining=teams.filter(team=>players.some(p=>p.team===team&&p.socket));
         if(remaining.length<2)finish(match,remaining[0]||null,now,true);
         else for(const p of players)if(p.socket&&p.respawn&&now>=p.respawn){
           relocate(match,p,arena,players,now);
           Object.assign(p,{hp:100,shield:100,overShield:maxOverShield,overShieldAt:0});
           for(const weapon of p.inventory)p.ammo[weapon]=weapons[weapon].magazine;
         }
       }
     }
     if(now>=publish)for(const p of players)p.socket?.volatile.emit('fpsState',state(match,p,now));
   }
   if(now>=publish)publish=now+50;
 },25).unref();
 return {register,training,availability,joinLate,release};
}
