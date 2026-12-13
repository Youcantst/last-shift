import {randomBytes,randomInt} from 'node:crypto';
import {bases,clearPath,floorAt,medusaRange,move} from './public/duel/arena.mjs';
const token=()=>randomBytes(24).toString('hex');
const dt=.025;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const readyInput=()=>({x:0,z:0,jump:false,grab:false});
const view=p=>({id:p.id,name:p.name,suit:p.suit,side:p.side,x:p.x,y:p.y,z:p.z,yaw:p.yaw,
 weapon:p.weapon,attack:p.attack,attackType:p.attackType,stone:p.stone,fall:p.fall,impact:p.impact,carry:p.carry,grabAt:p.grabAt});
export function attachIslandDuel(io){
 const matches=new Map();
 function finish(m){if(!matches.delete(m.id))return;for(const p of m.players)p.socket?.emit('islandEnd');m.onFinish();}
 function vote(m,now){
   m.phase='vote';m.until=now+10000;m.scores=[0,0];m.timeLeft=180000;m.winner=null;
   for(const [i,p] of m.players.entries())Object.assign(p,{vote:null,replay:false,x:i?2:-2,y:0,z:10,yaw:Math.PI,carry:false,stone:0,fall:0,input:readyInput()});
 }
 function countdown(m,now,reason='start'){
   m.phase='count';m.until=now+3000;m.timeLeft=180000;m.roundReason=reason;
   for(const p of m.players)Object.assign(p,bases[p.side].spawn,{y:0,vy:0,kx:0,kz:0,carry:false,grabAt:0,jumpHeld:false,
     attack:0,attackType:null,hitAt:0,stone:0,fall:0,impact:null,weapon:'bat',input:readyInput()});
 }
 function result(m,now){
   m.phase='result';m.until=now+30000;
   m.winner=m.scores[0]===m.scores[1]?null:m.players.find(p=>p.side===Number(m.scores[1]>m.scores[0])).id;
   for(const p of m.players){p.replay=false;p.carry=false;}
 }
 function selected(m){
   const [a,b]=m.players;
   return a.vote&&a.vote===b.vote?a.vote:(randomInt(2)?'both':'bat');
 }
 function stun(target,now,seconds,dx,dz){
   target.carry=false;target.grabAt=0;target.fall=now+seconds*1000;
   target.hitAt=0;target.impact={at:now,x:dx,z:dz};target.kx=dx;target.kz=dz;
 }
 function attack(p,q,now){
   const dist=distance(p,q);
   if(q.stone>now||Math.abs(p.y-q.y)>1.35||!clearPath(p,q))return;
   if(p.attackType==='medusa'){
     if(dist>medusaRange)return;
     q.carry=false;q.grabAt=0;q.stone=now+1000;q.fall=0;q.kx=q.kz=0;q.hitAt=0;
   }else{
     if(dist>2.7||((q.x-p.x)*Math.sin(p.yaw)+(q.z-p.z)*Math.cos(p.yaw))<dist*.48)return;
     const dx=dist>.06?(q.x-p.x)/dist:Math.sin(p.yaw),dz=dist>.06?(q.z-p.z)/dist:Math.cos(p.yaw);
     stun(q,now,2,dx*10.5,dz*10.5);
     q.impact.kind='bat';q.vy=Math.max(q.vy,3.3);
   }
 }
 function canGrab(p,q,now){
   const statue=bases[q.side].statue;
   return !p.carry&&p.stone<=now&&p.fall<=now&&p.y<1&&distance(p,statue)<1.65&&clearPath(p,{...statue,y:0});
 }
 function step(p,q,m,now){
   if(p.stone&&p.stone<=now){p.stone=0;stun(p,now,3,0,0);}
   if(p.stone>now)return;
   const down=p.fall>now;
   if(p.hitAt&&p.hitAt<=now){p.hitAt=0;attack(p,q,now);}
   const input=now-p.inputAt<240?p.input:readyInput();
   const length=Math.hypot(input.x,input.z),speed=p.carry?3.92:5.6;
   const scale=down?0:speed/Math.max(length,1);
   move(p,(input.x*scale+p.kx)*dt,(input.z*scale+p.kz)*dt);
   if(p.vy===0&&p.y-floorAt(p.x,p.z,p.y+.04)<.07&&input.jump&&!p.jumpHeld&&!down)p.vy=7.7;
   p.jumpHeld=input.jump;
   p.vy-=(p.vy>0?18:27)*dt;
   const y=p.y+p.vy*dt,ground=floorAt(p.x,p.z,p.y+.04);
   if(p.vy<=0&&y<=ground){p.y=ground;p.vy=0;}else p.y=y;
   p.kx*=.966;p.kz*=.966;
   if(down)return;
   if(input.grab&&canGrab(p,q,now)){
     p.grabAt||=now;
     if(now-p.grabAt>=1000){p.carry=true;p.grabAt=0;p.hitAt=0;q.socket?.emit('islandStolen',{name:p.name});}
   }else p.grabAt=0;
   const home=bases[p.side];
   if(p.carry&&p.y<1&&Math.abs(p.x-home.x)<4.6&&p.z>=-8.9&&p.z<=-.4){
     m.scores[p.side]++;
     if(m.scores[p.side]>=2)result(m,now);else countdown(m,now,'score');
   }
 }
 io.on('connection',socket=>{
   let m,p;
   const active=()=>Boolean(p&&matches.has(m.id));
   socket.on('islandJoin',(seat,ack)=>{
     if(p||typeof ack!=='function')return;
     const match=matches.get(seat?.match),player=match?.players.find(q=>q.access===seat?.access);
     if(!player||player.socket)return ack('ロビーから入り直してください');
     m=match;p=player;p.socket=socket;ack(null);
   });
   socket.on('islandVote',type=>{if(active()&&m.phase==='vote'&&['bat','both'].includes(type))p.vote=type;});
   socket.on('islandInput',value=>{
     if(!active()||m.phase!=='play'||!['x','z','yaw'].every(key=>Number.isFinite(value?.[key])))return;
     const limit=n=>Math.max(-1,Math.min(1,n));
     p.input={x:limit(value.x),z:limit(value.z),jump:value.jump===true,grab:value.grab===true};p.inputAt=Date.now();
     if(p.stone<=p.inputAt&&p.fall<=p.inputAt)p.yaw=value.yaw%(Math.PI*2);
   });
   socket.on('islandWeapon',weapon=>{if(active()&&m.phase==='play'&&!p.carry&&!p.hitAt&&(weapon==='bat'||weapon==='medusa'&&m.loadout==='both'))p.weapon=weapon;});
   socket.on('islandAttack',()=>{
     const now=Date.now();
     if(!active()||m.phase!=='play'||p.carry||p.stone>now||p.fall>now||p.hitAt)return;
     const medusa=p.weapon==='medusa';
     if(medusa?p.medusaAt>now:p.batAt>now)return;
     if(medusa)p.medusaAt=now+25000;else p.batAt=now+1000;
     p.attack=now;p.attackType=p.weapon;p.hitAt=now+(medusa?260:285);
   });
   socket.on('islandReplay',yes=>{
     if(!active()||m.phase!=='result')return;
     if(yes!==true){finish(m);return;}
     p.replay=true;
     if(m.players.every(q=>q.replay))vote(m,Date.now());
   });
   socket.on('islandLeave',()=>{if(active())finish(m);});
   socket.on('disconnect',()=>{if(active())finish(m);});
 });
 const timer=setInterval(()=>{
   const now=Date.now();
   for(const m of matches.values()){
     if(m.phase==='waiting'){
       if(m.players.every(p=>p.socket))vote(m,now);
       else if(now>m.until){finish(m);continue;}
     }
     if(m.phase==='vote'&&now>=m.until){
       m.loadout=selected(m);const flip=randomInt(2);
       for(const [i,p] of m.players.entries())Object.assign(p,{side:i^flip,batAt:0,medusaAt:0});
       countdown(m,now);
     }
     if(m.phase==='count'&&now>=m.until){m.phase='play';m.lastTick=now;}
     if(m.phase==='play'){
       m.timeLeft=Math.max(0,m.timeLeft-(now-m.lastTick));m.lastTick=now;
       if(!m.timeLeft)countdown(m,now,'timeout');
       else{
         const [a,b]=m.players;step(a,b,m,now);if(m.phase==='play')step(b,a,m,now);
       }
     }
     if(m.phase==='result'&&now>=m.until){finish(m);continue;}
     if(now-m.sent<45)continue;
     m.sent=now;
     const players=m.players.map((p,i)=>({...view(p),canGrab:m.phase==='play'&&canGrab(p,m.players[1-i],now)})),votes=['bat','both'].map(type=>m.players.filter(p=>p.vote===type).length);
     for(const p of m.players)p.socket?.volatile.emit('islandState',{now,phase:m.phase,until:m.until,timeLeft:m.timeLeft,roundReason:m.roundReason,
       scores:m.scores,loadout:m.loadout,votes,winner:m.winner,players,self:p.id,vote:p.vote,medusaAt:p.medusaAt,replay:p.replay});
   }
 },25);
 timer.unref();
 return {
   register(squad,onFinish){
     const id=token();
     const players=squad.map((p,i)=>({id:p.id,name:p.name,suit:p.suit,side:i,access:token(),x:i?2:-2,y:0,z:10,yaw:Math.PI,stone:0,fall:0}));
     matches.set(id,{id,players,onFinish,phase:'waiting',until:Date.now()+30000,scores:[0,0],timeLeft:180000,sent:0});
     return players.map(p=>({id:p.id,match:id,access:p.access}));
   },
   release(seat){const m=matches.get(seat?.match);if(m?.players.some(p=>p.access===seat.access))finish(m);}
 };
}
