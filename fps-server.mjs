import {randomBytes} from 'node:crypto';
import {maps,move,unstuck,slideDuration,slideSpeed,movementSpeed,heightStep,sampleGround,solidAt,spawn,respawnLocation,obstacle,direction,rayBox} from './public/fps/arena.mjs';
import {weapons,starter,medPrice} from './public/fps/arsenal.mjs';

const duration=120000,duelRespawn=3000,buyTime=30000,warmupTime=10000,targetScore=7;
const maxOverShield=90,overShieldDelay=5000,overShieldRate=100;
const teams=['A','B'];
let nextProjectile=0;
const roster=match=>[...match.seats.values()];
const active=p=>p.socket&&p.hp>0;
const eye=p=>p.y+(p.crouch||p.slide?1.04:1.59);
const token=()=>randomBytes(24).toString('hex');
const limit=(n,a,b)=>Math.max(a,Math.min(b,n));

export function attachFps(io){
 const matches=new Map();
 function buyPhase(match,now,first=false){
   match.phase=first?'warmup':'buy';match.until=now+(first?warmupTime:buyTime);match.started=0;
   match.bullets.length=0;match.kills={A:0,B:0};match.winner=null;match.round++;
   for(const p of roster(match).filter(p=>p.team)){
     Object.assign(p,spawn(p.team,p.index),{hp:100,shield:100,overShield:maxOverShield,overShieldAt:0,revealUntil:0,spawnTagUntil:0,stationaryAt:null,relocatedAt:0,respawn:0,lastShot:0,reload:0,heal:0,shopClosed:first,crouch:false,slide:0,slideAfter:0,input:{x:0,z:0},inputAt:0});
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
   match.bullets=match.bullets.filter(b=>{
     const through=Math.min(b.speed*dt,b.left),[x,y,z]=b.origin;
     let depth=Math.min(through,obstacle(arena,b.origin,b.vector)),hit=null;
     for(const enemy of roster(match)){
       if(!active(enemy)||enemy.team===b.team)continue;
       const distance=rayBox(b.origin,b.vector,[enemy.x-.33,enemy.y,enemy.z-.33],[enemy.x+.33,eye(enemy)+.18,enemy.z+.33]);
       if(distance<depth){depth=distance;hit=enemy;}
     }
     const end=[x+b.vector[0]*depth,y+b.vector[1]*depth,z+b.vector[2]*depth];
     b.left-=depth;b.travel+=depth;b.origin=end;
     if(hit){
       const critical=end[1]>eye(hit)-.12;
       const damage=Math.max(1,Math.round(b.damage*(critical?1.35:1)*(b.pellets>1?Math.max(.35,1-b.travel*.024):1)));
       const overAbsorbed=Math.min(hit.overShield,damage);
       hit.overShield-=overAbsorbed;
       hit.overShieldAt=now+overShieldDelay;
       const remaining=damage-overAbsorbed;
       const absorbed=Math.min(hit.shield,remaining);
       const healthDamage=Math.min(hit.hp,remaining-absorbed);
       hit.shield-=absorbed;hit.hp-=healthDamage;
       if(hit.heal)hit.heal=now+5000;
       hit.stationaryAt=null;
       hit.socket.emit('fpsImpact');
       const shieldDamage=overAbsorbed+absorbed,dealt=shieldDamage+healthDamage;
       if(b.shot){
         const total=b.shot.hits.get(hit.id);
         if(total){
           total.damage+=dealt;total.shieldDamage+=shieldDamage;total.healthDamage+=healthDamage;
         }else b.shot.hits.set(hit.id,{point:end,damage:dealt,shieldDamage,healthDamage});
       }else b.owner.socket?.emit('fpsHit',{point:end,damage:dealt,shieldDamage,healthDamage});
       if(!hit.hp){
         b.owner.cash+=150;match.kills[b.team]++;
         b.owner.socket?.emit('fpsElimination',{player:hit.name,defeated:false});
         hit.socket.emit('fpsElimination',{player:b.owner.name,defeated:true});
         hit.heal=hit.reload=0;
         hit.respawn=now+(match.duel?duelRespawn:Math.round(4000+11000*limit((now-match.started)/match.duration,0,1)));
       }
     }
     const flying=!hit&&b.left>0&&depth>=through-.0001;
     if(!flying){
       if(b.id)io.to(match.id).emit('fpsBulletStop',{id:b.id,distance:b.travel});
       if(b.shot&&!--b.shot.pending)showPelletTotals(b.shot);
     }
     return flying;
   });
 }
 function state(match,p,now){
   return {id:match.id,map:match.map,phase:match.phase,duel:match.duel,round:match.round,forfeit:match.forfeit,now,until:match.until,score:match.score,kills:match.kills,winner:match.winner,finished:match.finished,
     players:roster(match).filter(q=>q.socket&&q.team).map(q=>({id:q.id,name:q.name,team:q.team,x:q.x,y:q.y,z:q.z,yaw:q.yaw,pitch:q.pitch,hp:q.hp,shield:q.shield,overShield:q.overShield,suit:q.suit,respawn:q.respawn,spawnTagUntil:q.spawnTagUntil||0,slide:q.slide,slideDirection:q.slide?q.slideDirection:null,crouch:q.crouch,weapon:q.slots[q.slot],healing:Boolean(q.heal),aim:q.aim===true,sprint:q.sprint===true&&now-q.inputAt<190,airborne:Math.abs(q.vy||0)>.05||q.y>sampleGround(maps[match.map],q.x,q.z,q.y+.06)+.06})),
     me:{id:p.id,team:p.team,spectator:!p.team,inventory:p.inventory,relocatedAt:p.relocatedAt,canRelocate:canRelocate(match,p,now),revealUntil:match.duel&&p.hp?p.revealUntil:0,slots:p.slots,slot:p.slot,cash:p.cash,ammo:p.ammo,meds:p.meds,heal:p.heal,reload:p.reload,reloadDuration:p.reloadDuration,shopClosed:p.shopClosed}};
 }
 function close(match){
   matches.delete(match.id);
   for(const p of roster(match))p.socket?.emit('fpsEnd');
   match.onFinish();
 }
 function register(members,map,onFinish){
   if(members.length<2||members.length>10)return null;
   const duel=members.length===2;
   const match={id:token(),duel,duration,round:0,map:maps[map]?map:0,onFinish,seats:new Map(),phase:'connect',until:Date.now()+60000,score:{A:0,B:0},kills:{A:0,B:0},bullets:[]};
   matches.set(match.id,match);
   return members.map((member,i)=>addSeat(match,member,teams[i%2],Math.floor(i/2)));
 }
 function addSeat(match,{id,name,suit},team,index,late=false){
   const access=token();
   match.seats.set(access,{id,name,suit,team,index,late,socket:null,expires:late?Date.now()+20000:0,
     ...spawn(team,index),hp:0,shield:0,overShield:0,respawn:0,slide:0,crouch:false,
     cash:0,meds:1,inventory:[starter],slots:[starter,null,null],slot:0,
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
   return match.phase==='fight'&&active(p)&&p.stationaryAt!=null&&
     now-p.stationaryAt>=5000&&(now-p.inputAt>=190||Math.hypot(p.input.x,p.input.z)<.08)&&!p.crouch&&!p.slide&&!p.heal;
 }
 function relocate(match,p,arena,players,now){
   Object.assign(p,respawnLocation(arena,p,players),{
     crouch:false,slide:0,input:{x:0,z:0},inputAt:0,stationaryAt:null,respawn:0,relocatedAt:now,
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
       if(match.phase==='fight')relocate(match,p,maps[match.map],roster(match),Date.now());
       Object.assign(p,{hp:100,shield:100,overShield:maxOverShield,overShieldAt:0,shopClosed:match.phase!=='buy'});
     }
     reply(null);
   });
   socket.on('fpsLoaded',()=>{if(p&&match.phase==='connect')p.loaded=true;});
   socket.on('fpsRelocate',()=>{
     const now=Date.now();
     if(p&&canRelocate(match,p,now))relocate(match,p,maps[match.map],roster(match),now);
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
     if(live()&&p.y<=sampleGround(maps[match.map],p.x,p.z,p.y+.06)+.04&&!p.slide)p.vy=6.1;
   });
   socket.on('fpsStance',input=>{
     if(!live())return;
     const now=Date.now(),arena=maps[match.map];
     const valid=[input?.x,input?.z].every(Number.isFinite)&&Math.hypot(input.x,input.z)<=1.01;
     const vector=valid?input:now-p.inputAt<210?p.input:{x:0,z:0};
     const speed=Math.hypot(vector.x,vector.z);
     if(speed>.22){
       if(now<p.slideAfter||p.vy>.05||p.y>sampleGround(arena,p.x,p.z,p.y+.06)+.05)return;
       p.slide=now+slideDuration;p.slideAfter=now+1370;p.crouch=false;p.slideDirection={x:vector.x/speed,z:vector.z/speed};
     }else if(p.crouch){
       if(!solidAt(maps[match.map],p.x,p.y,p.z))p.crouch=false;
     }else p.crouch=true;
   });
   socket.on('fpsSwitch',slot=>{
     if(p?.hp>0&&!p.heal&&Number.isInteger(slot)&&p.slots[slot]){p.slot=slot;p.reload=0;}
   });
   socket.on('fpsEquip',(request,reply)=>{
     const {weapon,slot}=request||{};
     if(typeof reply!=='function')return;
     if(!p?.hp||p.heal||!['warmup','buy','fight'].includes(match.phase))return reply('今は装備を変更できません');
     if(!p.inventory.includes(weapon)||![0,1,2].includes(slot))return reply('武器を選んでください');
     const oldSlot=p.slots.indexOf(weapon);
     if(oldSlot===slot)return reply(null);
     if(oldSlot>=0)p.slots[oldSlot]=p.slots[slot];
     p.slots[slot]=weapon;p.slot=slot;p.reload=0;return reply(null);
   });
   socket.on('fpsHeal',reply=>{
     const feedback=typeof reply==='function'?reply:()=>{};
     if(!live())return feedback('交戦中に使えます');
     if(p.heal)return feedback('回復中です');
     if(!p.meds)return feedback('回復アイテムがありません');
     if(p.hp===100&&p.shield===100)return feedback('体力とシールドは満タンです');
     p.heal=Date.now()+5000;p.reload=0;p.aim=false;feedback(null);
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
     if(p.ammo[w.id]<w.magazine){
       p.reloadDuration=w.family==='sg'?(w.magazine-p.ammo[w.id])*w.reload/5:w.reload;
       p.reload=Date.now()+p.reloadDuration;
     }
   });
   socket.on('fpsFire',aiming=>{
     if(!live()||p.reload||p.heal)return;
     const now=Date.now(),w=weapons[p.slots[p.slot]];
     if(!p.ammo[w.id]||now-p.lastShot<w.interval)return;
     p.lastShot=now;p.ammo[w.id]--;
     if(typeof aiming==='boolean')p.aim=aiming;
     if(typeof aiming?.aim==='boolean'&&Number.isFinite(aiming.yaw)&&Number.isFinite(aiming.pitch)){
       p.aim=aiming.aim;p.yaw=Math.atan2(Math.sin(aiming.yaw),Math.cos(aiming.yaw));p.pitch=limit(aiming.pitch,-1.5,1.5);
     }
     const view=[p.x,eye(p),p.z],arena=maps[match.map],traces=[];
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
     const players=roster(match),arena=maps[match.map];
     if(match.phase==='connect'){
       if(players.filter(p=>p.team&&!p.late).every(p=>p.socket&&p.loaded))buyPhase(match,now,true);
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
         if(!active(p))continue;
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
         move(arena,p,vector.x*speed*dt,vector.z*speed*dt,fenced);heightStep(arena,p,dt);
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
         stepBullets(match,arena,now,dt);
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
 return {register,availability,joinLate,release};
}
