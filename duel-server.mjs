import {suitIndex} from './public/rules.mjs';
import {duelGateZ as gateZ,isBuildInFront} from './public/build-lab/build-reach.mjs';
import {randomBytes} from 'node:crypto';

const weapons={ar:{damage:32,delay:127,range:87},shotgun:{damage:88,delay:850,range:25},sniper:{damage:122,delay:1060,range:125},smg:{damage:19,delay:74,range:52}};
export function attachDuels(io){
 const rooms=new Map();
 const values=room=>[...room.players.values()];
 function snapshot(room){
   return {code:room.code,host:room.host,phase:room.phase,starts:room.starts,returns:room.returns,
     gate:room.phase!=='lobby'&&(room.phase!=='fight'||Date.now()>=room.returns),winner:room.winner,players:values(room).map(({last,lastShot,...p})=>p)};
 }
 const publicRooms=()=>[...rooms.values()].filter(r=>r.players.size<4).map(r=>({
   code:r.code,host:r.players.get(r.host).name,count:r.players.size
 }));
 function publishRooms(){io.emit('duelRooms',publicRooms());}
 function publish(room){io.to(room.code).emit('duelState',snapshot(room));}
 function prepare(room){
   room.fighters=values(room).slice(0,2);
   room.phase='approach';room.pieces=new Map();room.starts=0;room.returns=0;room.winner=null;
   for(const player of values(room)){
     const side=room.fighters.indexOf(player);
     Object.assign(player,{side,x:0,y:side<0?0:1.6,z:side===0?gateZ+4.25:side===1?gateZ-4.25:-24,yaw:side===1?Math.PI:0,hp:100,shield:100,last:0,lastShot:0});
   }
   io.to(room.code).emit('duelReset');
 }
 function touching(player){
   const distance=(player.z-gateZ)*(player.side===0?1:-1);
   return Math.abs(player.x)<1.35&&player.y<1.3&&distance>=.18&&distance<.9;
 }
 io.on('connection',socket=>{
   let room,player;
   function leave(){
     if(!room)return;
     const old=room,active=player.side>=0;
     room.players.delete(socket.id);socket.leave(room.code);room=null;player=null;
     if(!old.players.size){rooms.delete(old.code);publishRooms();return;}
     if(old.host===socket.id)old.host=values(old)[0].id;
     if(active){
       old.phase='lobby';for(const p of values(old))p.side=-1;
       if(old.players.size>=2)prepare(old);
     }
     publish(old);publishRooms();
   }
   socket.on('duelList',reply=>{if(typeof reply==='function')reply(publicRooms());});
   socket.on('disconnect',leave);
   socket.on('duelLeave',leave);
   socket.on('duelJoin',(data,reply)=>{
     if(typeof reply!=='function')return;
     const name=typeof data?.name==='string'?data.name.trim().slice(0,16):'';
     if(room)return reply(room.code===data?.code?null:'すでにルームへ参加しています');
     if(!name)return reply('名前を入力してください');
     const code=typeof data.code==='string'?data.code.trim().toUpperCase():'';
     if(!code&&data.create!==true&&data.code!=='')return reply('招待コードを入力してください');
     if(!code){
       if(rooms.size>=300)return reply('部屋を作れませんでした');
       let next;do{next=randomBytes(3).toString('hex').toUpperCase();}while(rooms.has(next));
       room={code:next,host:socket.id,phase:'lobby',players:new Map()};
       rooms.set(next,room);
     }else{
       room=rooms.get(code);
       if(!room)return reply('ルームが見つかりません');
       if(room.players.size>=4){room=null;return reply('ルームが満員です（4人）');}
     }
     player={id:socket.id,name,side:-1,x:0,y:0,z:-25,yaw:0,hp:100,shield:100,last:0,lastShot:0,
       suit:suitIndex(data.suit)};
     room.players.set(player.id,player);socket.join(room.code);reply(null);
     if(room.phase==='lobby'&&room.players.size>=2)prepare(room);
     publish(room);publishRooms();
   });
   socket.on('duelMove',data=>{
     if(!room||player.side<0||!['approach','fight'].includes(room.phase))return;
     const {x,y,z,yaw}=data||{};
     if(![x,y,z,yaw].every(Number.isFinite)||Math.abs(x)>30||z>10||z< -37||y<0||y>38)return;
     const now=Date.now(),elapsed=Math.min(250,now-(player.last||now-60));
     if(Math.hypot(x-player.x,z-player.z)>1.1+elapsed*.009)return;
     if(room.phase==='approach'&&(z-gateZ)*(player.side===0?1:-1)<.18)return;
     const closed=room.phase!=='fight'||now>=room.returns;
     if(closed&&Math.abs(x)<1.9&&Math.min(y,player.y)<2.4&&((player.z-gateZ)*(z-gateZ)<0||(Math.abs(z-gateZ)<.19&&Math.abs(player.z-gateZ)>=.19)))return;
     Object.assign(player,{x,y,z,yaw,last:now});
   });
   socket.on('duelFire',data=>{
     if(room?.phase!=='fight'||player.side<0)return;
     const weapon=weapons[data?.kind],mark=room.fighters.find(p=>p!==player);
     const now=Date.now();
     if(!weapon||!mark||data.target!==mark.id||now-player.lastShot<weapon.delay-10)return;
     const dx=mark.x-player.x,dz=mark.z-player.z,distance=Math.hypot(dx,dz,mark.y-player.y);
     if(distance>weapon.range||(-dx*Math.sin(player.yaw)-dz*Math.cos(player.yaw))/Math.max(.1,distance)<.50)return;
     const t=(gateZ-player.z)/dz;
     if(now>=room.returns&&t>0&&t<1&&Math.abs(player.x+dx*t)<1.9&&player.y+1.4+(mark.y-player.y)*t<2.4)return;
     player.lastShot=now;
     const amount=weapon===weapons.shotgun?Math.round(weapon.damage*Math.max(.28,1-Math.max(0,distance-5)*.052)):weapon.damage;
     const absorbed=Math.min(mark.shield,amount);
     mark.shield-=absorbed;mark.hp=Math.max(0,mark.hp-(amount-absorbed));
     socket.emit('duelHit',{amount,shield:absorbed>0,x:mark.x,y:mark.y+1.32,z:mark.z});
     if(!mark.hp){room.phase='result';room.winner=player.id;room.next=now+4500;publish(room);}
   });
   socket.on('duelBuild',data=>{
     if(room?.phase!=='fight'||player.side<0||!data||typeof data!=='object')return;
     const {key,kind,bits,remove,turn,x,y,z}=data;
     if(typeof key!=='string'||key.length>64||!['wall','floor','ramp','roof'].includes(kind)||
       ![x,y,z,turn,bits].every(Number.isFinite)||Math.hypot(x-player.x,z-player.z)>15||y<0||y>40)return;
     const piece={key,kind,bits,remove:remove===true,turn,x,y,z};
     const existing=room.pieces.get(key);
     if(!existing){
       if(piece.remove)return;
       if(!isBuildInFront({x,y,z,type:kind,angle:turn},player,.42)||Math.hypot(x-player.x,z-player.z)>9){
         socket.emit('duelBuild',{key,remove:true});return;
       }
     }else if(existing.x!==x||existing.y!==y||existing.z!==z||existing.kind!==kind||existing.turn!==turn)return;
     if(piece.remove)room.pieces.delete(key);else room.pieces.set(key,piece);
     socket.to(room.code).emit('duelBuild',piece);
   });
 });
 setInterval(()=>{
   const now=Date.now();
   for(const room of rooms.values()){
     if(room.phase==='approach'){
       if(room.fighters.every(touching)){
         room.starts||=now+1000;
         if(now>=room.starts){room.phase='fight';room.returns=now+2000;}
       }else room.starts=0;
     }
     if(room.phase==='result'&&now>=room.next&&room.players.size>=2){
       if(room.players.size>2){
         const loser=room.fighters.find(p=>p.id!==room.winner);
         if(loser&&room.players.has(loser.id)){room.players.delete(loser.id);room.players.set(loser.id,loser);}
       }
       prepare(room);
     }
     publish(room);
   }
 },60);
}
