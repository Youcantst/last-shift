import {jumpDuration,jumpHeight} from './public/jump.mjs';
import {randomBytes} from 'node:crypto';
import {attachAdminAccess} from './admin-access.mjs';
import {weapons,canWalk,spawn,direction,wallDistance,rayBox} from './public/build-lab/town.mjs';

const teams=['A','B'];
const count=(room,team)=>[...room.players.values()].filter(p=>p.team===team).length;
const armory=()=>Object.fromEntries(Object.entries(weapons).map(([key,value])=>[key,value.magazine]));
const publicPlayer=({id,name,team,hp,inRound,x,z,yaw,weapon,ready,jumpAt})=>({id,name,team,hp,inRound,x,z,yaw,weapon,ready,jumpAt});

export function attachDuels(io){
 const rooms=new Map();
 const roomList=()=>[...rooms.values()].map(room=>({
   code:room.code,title:room.title,phase:room.phase,A:count(room,'A'),B:count(room,'B')
 }));
 function reveal(room,now){
   for(const p of room.players.values()){
     const self=io.sockets.get(p.id);
     self?.emit('duelState',{
       code:room.code,title:room.title,phase:room.phase,until:room.until,now,winner:room.winner,
       players:[...room.players.values()].map(publicPlayer),
       me:{ammo:p.ammo,weapon:p.weapon,reloadUntil:p.reloadUntil,admin:self.data.gameAdmin===true,god:p.god,wall:p.wall,lock:p.lock}
     });
   }
 }
 function finishRound(room,now){
   const alive=teams.filter(team=>[...room.players.values()].some(p=>p.team===team&&p.inRound&&p.hp>0));
   if(alive.length===2&&now<room.until)return;
   room.phase='result';room.winner=alive.length===1?alive[0]:null;room.until=now+3900;
 }
 function startRound(room,now){
   room.phase='fight';room.until=now+90000;room.winner=null;
   for(const team of teams){
     let index=0;
     for(const p of room.players.values()){
       if(p.team!==team)continue;
       Object.assign(p,spawn(team,index++),{hp:100,inRound:true,ammo:armory(),reloadUntil:0,lastShot:0,jumpAt:0,ads:false,input:{},inputAt:0});
     }
   }
 }
 function fallback(room,now){
   const both=teams.every(team=>count(room,team)>0);
   if(!both){room.phase='waiting';room.until=0;}
   else if(room.phase==='waiting'){
     room.phase='loadout';room.until=now+15000;
     for(const p of room.players.values())p.ready=false;
   }
 }
 io.on('connection',socket=>{
   attachAdminAccess(socket);
   let room,player;
   socket.emit('duelRooms',roomList());
   socket.on('duelList',reply=>{if(typeof reply==='function')reply(roomList());});
   function leave(){
     if(!room)return;
     room.players.delete(socket.id);
     if(!room.players.size)rooms.delete(room.code);
     else{
       if(room.phase==='fight')finishRound(room,Date.now());
       else if(room.phase==='loadout')fallback(room,Date.now());
     }
     room=null;player=null;io.emit('duelRooms',roomList());
   }
   socket.on('disconnect',leave);
   socket.on('duelLeave',leave);
   socket.on('duelJoin',(data,reply)=>{
     if(typeof reply!=='function')return;
     if(room)return reply('すでに参加しています');
     const name=typeof data?.name==='string'?data.name.trim().slice(0,16):'';
     const team=data?.team;
     if(!name||!teams.includes(team))return reply('名前とチームを選んでください');
     if(data.create===true){
       if(rooms.size>=300)return reply('ルーム数の上限です');
       let code;do{code=randomBytes(3).toString('hex').toUpperCase();}while(rooms.has(code));
       const title=typeof data.title==='string'?data.title.trim().slice(0,30):'';
       room={code,title:title||name+'の部屋',phase:'waiting',players:new Map(),until:0,winner:null};
       rooms.set(code,room);
     }else{
       if(typeof data.code!=='string')return reply('招待コードを入力してください');
       const existing=rooms.get(data.code.trim().toUpperCase());
       if(!existing)return reply('ルームが見つかりません');
       if(count(existing,team)>=3)return reply(team+'チームは満員です');
       room=existing;
     }
     player={id:socket.id,name,team,...spawn(team,count(room,team)),hp:0,inRound:false,weapon:'ar',
       ammo:armory(),input:{},inputAt:0,reloadUntil:0,lastShot:0,jumpAt:0,ready:false,ads:false};
     room.players.set(socket.id,player);
     fallback(room,Date.now());
     reply(null);reveal(room,Date.now());io.emit('duelRooms',roomList());
   });
   socket.on('duelTeam',team=>{
     if(!room||!['waiting','loadout'].includes(room.phase)||!teams.includes(team)||player.team===team||count(room,team)>=3)return;
     player.team=team;player.ready=false;
     fallback(room,Date.now());io.emit('duelRooms',roomList());
   });
   socket.on('duelReady',()=>{
     if(room?.phase!=='loadout')return;
     player.ready=true;
     if([...room.players.values()].every(p=>p.ready))startRound(room,Date.now());
   });
   socket.on('duelJump',()=>{
     if(room?.phase!=='fight'||!player.inRound||!player.hp)return;
     const now=Date.now();
     if(now-player.jumpAt>=jumpDuration+160)player.jumpAt=now;
   });
   socket.on('duelInput',data=>{
     if(!player?.inRound||player.hp<=0||room.phase!=='fight')return;
     const {x,z,yaw,pitch}=data||{};
     if(![x,z,yaw,pitch].every(Number.isFinite)||Math.hypot(x,z)>1.01)return;
     Object.assign(player,{yaw:Math.atan2(Math.sin(yaw),Math.cos(yaw)),ads:data?.ads===true,pitch:Math.max(-1.5,Math.min(1.5,pitch)),input:{x,z},inputAt:Date.now()});
   });
   socket.on('duelEquip',key=>{
     if(!player||room.phase==='fight'||player.ready&&room.phase==='loadout'||!Object.hasOwn(weapons,key)||player.weapon===key)return;
     player.weapon=key;player.reloadUntil=0;
   });
   socket.on('duelReload',()=>{
     if(room?.phase!=='fight'||!player.inRound||!player.hp||player.reloadUntil)return;
     if(player.ammo[player.weapon]<weapons[player.weapon].magazine)player.reloadUntil=Date.now()+weapons[player.weapon].reload;
   });
   socket.on('duelAdmin',settings=>{
     if(!socket.data.gameAdmin||!player)return;
     player.god=settings?.god===true;player.wall=settings?.wall===true;player.lock=settings?.lock===true;
   });
   socket.on('duelFire',()=>{
     if(room?.phase!=='fight'||!player.inRound||!player.hp)return;
     const now=Date.now(),weapon=weapons[player.weapon];
     if(now-player.lastShot<weapon.interval||!player.ammo[player.weapon])return;
     if(player.reloadUntil&&player.weapon!=='shotgun')return;
     player.reloadUntil=0;player.lastShot=now;player.ammo[player.weapon]--;
     const origin=[player.x,1.57+jumpHeight(now-player.jumpAt),player.z];
     const enemies=[...room.players.values()].filter(p=>p.team!==player.team&&p.inRound&&p.hp>0);
     const impacts=new Map();
     for(let i=0;i<weapon.pellets;i++){
       const angle=Math.random()*Math.PI*2,spread=Math.sqrt(Math.random())*weapon.spread*(player.ads?.56:1)*(jumpHeight(now-player.jumpAt)>.08?1.65:1);
       const vector=direction(player.yaw+Math.cos(angle)*spread,player.pitch+Math.sin(angle)*spread);
       let distance=Math.min(wallDistance(origin,vector),weapon.range),target=null;
       for(const enemy of enemies){
         const height=jumpHeight(now-enemy.jumpAt);
         const hit=rayBox(origin,vector,[enemy.x-.34,height,enemy.z-.34],[enemy.x+.34,height+1.78,enemy.z+.34]);
         if(hit<distance){distance=hit;target=enemy;}
       }
       if(target&&!target.god&&target.hp>0){
         const amount=Math.round(weapon.damage*(vector[1]*distance+origin[1]-jumpHeight(now-target.jumpAt)>1.48?1.45:1)*(weapon.pellets>1?Math.max(.35,1-distance*.029):1));
         target.hp=Math.max(0,target.hp-amount);
         const hit=impacts.get(target.id)||{damage:0,point:origin.map((v,i)=>v+vector[i]*distance)};
         hit.damage+=amount;impacts.set(target.id,hit);
         io.to(target.id).emit('duelImpact');
       }
     }
     socket.emit('duelShot',{weapon:player.weapon,hits:[...impacts.values()]});
     finishRound(room,now);
   });
 });
 setInterval(()=>{
   const now=Date.now();
   for(const room of rooms.values()){
     if(room.phase==='loadout'&&now>=room.until)startRound(room,now);
     if(room.phase==='result'&&now>=room.until){room.phase='waiting';fallback(room,now);}
     if(room.phase==='fight'){
       for(const p of room.players.values()){
         if(!p.inRound||p.hp<=0)continue;
         if(p.reloadUntil&&now>=p.reloadUntil){
           if(p.weapon==='shotgun')p.ammo.shotgun++;
           else p.ammo[p.weapon]=weapons[p.weapon].magazine;
           p.reloadUntil=p.ammo[p.weapon]<weapons[p.weapon].magazine?now+weapons[p.weapon].reload:0;
         }
         if(now-p.inputAt>180)continue;
         const x=p.x+(p.input.x||0)*.167,z=p.z+(p.input.z||0)*.167;
         if(canWalk(x,p.z))p.x=x;
         if(canWalk(p.x,z))p.z=z;
       }
       finishRound(room,now);
     }
     reveal(room,now);
   }
 },40).unref();
}
