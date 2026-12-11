import {attachAdminAccess} from './admin-access.mjs';
import {randomBytes} from 'node:crypto';
import {arrival,checkpoint,command,grantItem,newPlayer,newRun,step,view} from './public/expedition/game.mjs';

export function attachExpedition(namespace){
 const runs=new Map(),saved=new Map(),active=new Map();
 const validCode=code=>typeof code==='string'&&/^[A-F0-9]{8}$/.test(code);
 const validKey=value=>typeof value==='string'&&/^[a-f0-9]{48}$/.test(value);
 const reply=(callback,value)=>{if(typeof callback==='function')callback(value);};
 function save(run,player,token){
   const state=checkpoint(player);state.tour=run.code;
   saved.set(token,{at:Date.now(),state});return state;
 }
 function roomCode(){
   let code;
   do{code=randomBytes(4).toString('hex').toUpperCase();}while(runs.has(code));
   return code;
 }
 namespace.on('connection',socket=>{
   attachAdminAccess(socket);
   let run,player,token;
   function leave(){
     if(!player)return;
     save(run,player,token);run.players.delete(player.id);run.updated=Date.now();
     if(active.get(token)===socket)active.delete(token);
     run=player=token=null;
   }
   socket.on('start',(request,callback)=>{
     if(player||!request||!validKey(request.token))return reply(callback,{error:'探索を開始できません'});
     const name=typeof request.name==='string'?request.name.replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,16):'';
     if(!name)return reply(callback,{error:'名前を入力してください'});
     if(active.has(request.token))return reply(callback,{error:'この探索は別のタブで開いています'});
     const former=saved.get(request.token)?.state;
     const resume=former?.tour===(request.mode==='join'?request.code:request.save?.tour)?former:request.save||former;
     if(request.mode==='resume'&&!validCode(resume?.tour))return reply(callback,{error:'この端末にオンラインのセーブがありません'});
     const code=request.mode==='resume'?resume.tour:request.mode==='join'&&typeof request.code==='string'?request.code.trim().toUpperCase():null;
     if(code&&!validCode(code))return reply(callback,{error:'探索コードは8桁です'});
     if(request.mode==='join'&&!runs.has(code))return reply(callback,{error:'その探索は見つかりません'});
     const next=runs.get(code);
     if(next?.players.size>=8)return reply(callback,{error:'探索は満員です'});
     if(!next&&runs.size>=180)return reply(callback,{error:'探索サーバーが混み合っています'});
     run=next||newRun(code||roomCode());
     runs.set(run.code,run);
     token=request.token;
     const from=resume?.tour===run.code?resume:null;
     player=newPlayer(socket.id,name,from,arrival(run));
     player.tour=run.code;
     run.players.set(player.id,player);active.set(token,socket);
     reply(callback,{state:view(run,player,Date.now())});
   });
   socket.on('expeditionGrant',(request,callback)=>{
     if(!player||!socket.data.gameAdmin)return reply(callback,{error:'探索中に管理者認証が必要です'});
     const amount=grantItem(player,request?.type,request?.quantity);
     if(!amount)return reply(callback,{error:'種類・数量・持ち物の空きを確認してください'});
     save(run,player,token);reply(callback,{amount,state:view(run,player,Date.now())});
   });
   socket.on('action',(data,callback)=>{
     if(!player)return;
     const message=command(run,player,data);
     if(data?.type!=='move'){
       const state=view(run,player,Date.now());save(run,player,token);
       reply(callback,{message,state});
     }
   });
   socket.on('leave',callback=>{
     const state=player&&save(run,player,token);
     leave();reply(callback,state);
   });
   socket.on('disconnect',leave);
 });
 let previous=Date.now(),lastSend=0,lastSave=0;
 const ticker=setInterval(()=>{
   const now=Date.now(),dt=Math.min(.20,(now-previous)/1000);
   previous=now;
   for(const [code,run] of runs){
     if(!run.players.size){
       if(now-run.updated>1800000)runs.delete(code);
       continue;
     }
     step(run,now,dt);
     for(const player of run.players.values()){
       if(now-lastSave>=1500){
         for(const [token,socket] of active)if(socket.id===player.id){save(run,player,token);break;}
       }
       if(now-lastSend>=95)namespace.to(player.id).volatile.emit('state',view(run,player,now));
     }
   }
   if(now-lastSend>=95)lastSend=now;
   if(now-lastSave>=1500){
     lastSave=now;
     for(const [key,value] of saved)if(now-value.at>86400000)saved.delete(key);
   }
 },50);
 ticker.unref();
 return {
   launch(existing){
     if(runs.has(existing))return existing;
     if(runs.size>=180)return null;
     const code=existing||roomCode();
     runs.set(code,newRun(code));return code;
   }
 };
}
