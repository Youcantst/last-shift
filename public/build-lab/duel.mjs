export function duelClient({changed,reset,hit,build,error}){
 const socket=io('/duel');
 let state=null, joining=false, onRooms;
 socket.on('duelRooms',rooms=>onRooms?.(rooms));
 socket.on('duelState',value=>{state=value;changed(value);});
 socket.on('duelReset',reset);
 socket.on('duelHit',hit);
 socket.on('duelBuild',build);
 socket.on('disconnect',()=>{if(state){state=null;changed(null);error('接続が切れました');}});
 return {
   get state(){return state;},get id(){return socket.id;},
   list(callback){onRooms=callback;socket.timeout(5000).emit('duelList',(err,rooms)=>callback(err?[]:rooms));},
   join(data){
     if(joining)return;
     joining=true;socket.timeout(5000).emit('duelJoin',data,(err,message)=>{
       joining=false;if(err||message)error(message||'接続できませんでした');
     });
   },
   leave(){socket.emit('duelLeave');state=null;changed(null);},
   move(p){socket.volatile.emit('duelMove',{x:p.x,y:p.y,z:p.z,yaw:p.yaw});},
   fire(kind,target){socket.emit('duelFire',{kind,target});},
   build(p,remove=false){socket.emit('duelBuild',{key:p.key,kind:p.type,x:p.x,y:p.y,z:p.z,turn:p.angle,bits:p.mask,remove});},
 };
}
